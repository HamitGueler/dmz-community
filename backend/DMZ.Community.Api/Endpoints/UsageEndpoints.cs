using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Endpoints;

/// <summary>
/// Nutzungsstatistik (README, Abschnitt 20). Die App meldet gesammelte Zähler ohne Anmeldung und ohne Geräte-ID;
/// gespeichert wird nur „Ereignis X am Tag Y so oft“ (bei Beiträgen und Aktionen zusätzlich deren ID). Ansehen und Zurücksetzen nur Admins.
/// </summary>
public static class UsageEndpoints
{
    public static void MapUsageEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/usage", async (UsageInput r, AppDb db, TimeProvider time, CancellationToken ct) =>
        {
            var items = r.Events ?? [];
            if (items.Count == 0) return Results.NoContent();
            if (items.Count > Usage.MaxItems) return Results.ValidationProblem(AuthEndpoints.Err("events", $"Höchstens {Usage.MaxItems} Einträge je Sendung."));
            var sums = new Dictionary<(string Name, Guid Ref), int>();
            foreach (var it in items)
            {
                var name = it.Name?.Trim() ?? "";
                if (!Usage.Known(name)) return Results.ValidationProblem(AuthEndpoints.Err("events", "Unbekanntes Ereignis."));
                if (it.Count is < 1 or > Usage.MaxCount) return Results.ValidationProblem(AuthEndpoints.Err("events", $"Anzahl muss zwischen 1 und {Usage.MaxCount} liegen."));
                // Ein Bezug ist nur bei Beiträgen und Aktionen erlaubt; sonst wird er verworfen statt gespeichert.
                var key = (name, Usage.WithRef.Contains(name) ? it.Ref ?? Guid.Empty : Guid.Empty);
                sums[key] = Math.Min(Usage.MaxCount, sums.GetValueOrDefault(key) + it.Count);
            }
            // Nur IDs, die es als Beitrag oder Aktion gibt; erfundene IDs zählen ohne Bezug.
            var refs = sums.Keys.Select(k => k.Ref).Where(g => g != Guid.Empty).Distinct().ToList();
            var known = refs.Count == 0 ? [] : (await db.Posts.Where(p => refs.Contains(p.Id)).Select(p => p.Id).ToListAsync(ct))
                .Concat(await db.Campaigns.Where(c => refs.Contains(c.Id)).Select(c => c.Id).ToListAsync(ct)).ToHashSet();

            var day = Usage.Today(time);
            var added = false;
            foreach (var group in sums.GroupBy(kv => (kv.Key.Name, Ref: known.Contains(kv.Key.Ref) ? kv.Key.Ref : Guid.Empty)))
                added |= await AddAsync(db, day, group.Key.Name, group.Key.Ref, group.Sum(kv => kv.Value), ct);
            // Neue Zeile heißt meist: neuer Tag. Dann alte Tage entfernen (eine Abfrage).
            if (added)
            {
                var cutoff = day.AddMonths(-Usage.KeepMonths);
                await db.Usage.Where(u => u.Day < cutoff).ExecuteDeleteAsync(ct);
            }
            return Results.NoContent();
        }).RequireRateLimiting(AuthSetup.UsageRateLimit);

        var admin = app.MapGroup("/api/admin").RequireAuthorization(AuthSetup.AdminPolicy);

        // Monate rückwärts ab dem laufenden Monat (1–24), dazu die meistgesehenen Beiträge und Aktionen im Zeitraum.
        admin.MapGet("/usage", async (AppDb db, TimeProvider time, int? months, CancellationToken ct) =>
        {
            var n = Math.Clamp(months ?? 6, 1, 24);
            var today = Usage.Today(time);
            var from = new DateOnly(today.Year, today.Month, 1).AddMonths(-(n - 1));
            var rows = await db.Usage.AsNoTracking().Where(u => u.Day >= from && u.Day <= today)
                .GroupBy(u => new { u.Day.Year, u.Day.Month, u.Name })
                .Select(g => new { g.Key.Year, g.Key.Month, g.Key.Name, Count = g.Sum(x => x.Count) }).ToListAsync(ct);
            var list = new List<UsageMonthDto>();
            for (var m = from; m <= today; m = m.AddMonths(1))
                list.Add(new UsageMonthDto($"{m:yyyy-MM}", rows.Where(x => x.Year == m.Year && x.Month == m.Month).ToDictionary(x => x.Name, x => x.Count)));

            var perRef = await db.Usage.AsNoTracking().Where(u => u.Day >= from && u.Day <= today && u.Ref != Guid.Empty)
                .GroupBy(u => new { u.Ref, u.Name }).Select(g => new { g.Key.Ref, g.Key.Name, Count = g.Sum(x => x.Count) }).ToListAsync(ct);
            var ids = perRef.Select(x => x.Ref).Distinct().ToList();
            var titles = (await db.Posts.AsNoTracking().Where(p => ids.Contains(p.Id)).Select(p => new { p.Id, p.Title }).ToListAsync(ct))
                .Select(p => (p.Id, Kind: "post", p.Title))
                .Concat((await db.Campaigns.AsNoTracking().Where(c => ids.Contains(c.Id)).Select(c => new { c.Id, c.Title }).ToListAsync(ct)).Select(c => (c.Id, Kind: "campaign", c.Title)))
                .ToDictionary(t => t.Id);
            var top = perRef.GroupBy(x => x.Ref).Where(g => titles.ContainsKey(g.Key))
                .Select(g => new UsageTopDto(g.Key, titles[g.Key].Kind, titles[g.Key].Title,
                    g.Where(x => x.Name is "postView" or "campaignView").Sum(x => x.Count),
                    g.Where(x => x.Name is "linkOpen" or "videoOpen").Sum(x => x.Count)))
                .OrderByDescending(t => t.Views).ThenByDescending(t => t.Opens).ThenBy(t => t.Title, StringComparer.CurrentCulture).Take(10).ToList();
            return Results.Ok(new UsageReportDto(from, today, list, top));
        });

        admin.MapDelete("/usage", async (AppDb db) => { await db.Usage.ExecuteDeleteAsync(); return Results.NoContent(); });
    }

    /// <summary>Zähler erhöhen oder anlegen. Legt eine zweite Sendung dieselbe Zeile gleichzeitig an, wird einmal neu versucht.</summary>
    static async Task<bool> AddAsync(AppDb db, DateOnly day, string name, Guid reference, int count, CancellationToken ct)
    {
        for (var attempt = 0; ; attempt++)
        {
            var updated = await db.Usage.Where(u => u.Day == day && u.Name == name && u.Ref == reference)
                .ExecuteUpdateAsync(s => s.SetProperty(u => u.Count, u => u.Count + count), ct);
            if (updated > 0) return false;
            var row = new UsageCount { Day = day, Name = name, Ref = reference, Count = count };
            db.Usage.Add(row);
            try { await db.SaveChangesAsync(ct); return true; }
            catch (DbUpdateException) when (attempt == 0) { db.Entry(row).State = EntityState.Detached; }
        }
    }
}
