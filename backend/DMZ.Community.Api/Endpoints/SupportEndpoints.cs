using System.Security.Claims;
using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Endpoints;

/// <summary>
/// Freiwillige Unterstützung der App (README, Abschnitt 21). Bezahlt wird außerhalb der App (Spendenformular der
/// Webseite oder Dauerauftrag); die Statistik beruht daher auf freiwilligen Meldungen aus der App und auf Einträgen der
/// Verwaltung. Melden geht ohne Anmeldung; ein Name wird nur gespeichert, wenn die angemeldete Person das wählt.
/// Ansehen und Eintragen: Admin und Kasse.
/// </summary>
public static class SupportEndpoints
{
    public const int MinCents = 199, MaxCents = 100_000, KeepMonths = 25;
    static readonly HashSet<string> AppVias = ["webform", "standingOrder"];
    static readonly HashSet<string> AdminVias = ["webform", "standingOrder", "other"];

    public static void MapSupportEndpoints(this IEndpointRouteBuilder app)
    {
        // Melden oder ändern. Die Kennung erzeugt die App zufällig je Unterstützung; sie ist zugleich das Geheimnis zum Ändern.
        app.MapPut("/api/support/pledges/{id:guid}", async (Guid id, SupportPledgeInput r, ClaimsPrincipal p, AppDb db, TimeProvider time, CancellationToken ct) =>
        {
            if (id == Guid.Empty) return Results.ValidationProblem(AuthEndpoints.Err("id", "Ungültige Kennung."));
            if (Validate(r.AmountCents, r.Via, AppVias) is { } bad) return bad;
            Guid? userId = null;
            if (r.Share && p.UserId() is { } uid && await db.Users.AnyAsync(u => u.Id == uid && u.Status != MemberStatus.Blocked, ct)) userId = uid;

            var today = Usage.Today(time);
            var row = await db.SupportPledges.FirstOrDefaultAsync(x => x.Id == id, ct);
            // Einträge der Verwaltung lassen sich aus der App nicht überschreiben.
            if (row is { Source: not "app" }) return Results.NotFound();
            if (row is null)
            {
                row = new SupportPledge { Id = id, Source = "app", StartedOn = today };
                db.SupportPledges.Add(row);
            }
            else if (row.EndedOn is not null) { row.EndedOn = null; row.StartedOn = today; }
            row.AmountCents = r.AmountCents;
            row.Via = r.Via!;
            row.UserId = userId;
            row.UpdatedAt = time.GetUtcNow();
            await db.SaveChangesAsync(ct);
            await CleanupAsync(db, today, ct);
            return Results.NoContent();
        }).RequireRateLimiting(AuthSetup.SupportRateLimit);

        // Beenden. Antwortet immer gleich, damit sich nicht ausprobieren lässt, welche Kennungen es gibt.
        app.MapDelete("/api/support/pledges/{id:guid}", async (Guid id, AppDb db, TimeProvider time, CancellationToken ct) =>
        {
            var today = Usage.Today(time);
            await db.SupportPledges.Where(x => x.Id == id && x.Source == "app" && x.EndedOn == null)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.EndedOn, today).SetProperty(x => x.UpdatedAt, time.GetUtcNow()), ct);
            return Results.NoContent();
        }).RequireRateLimiting(AuthSetup.SupportRateLimit);

        var cash = app.MapGroup("/api/admin").RequireAuthorization(AuthSetup.CashPolicy);

        cash.MapGet("/support", async (AppDb db, TimeProvider time, int? months, CancellationToken ct) =>
        {
            var n = Math.Clamp(months ?? 12, 1, 24);
            var today = Usage.Today(time);
            var from = new DateOnly(today.Year, today.Month, 1).AddMonths(-(n - 1));
            var rows = await db.SupportPledges.AsNoTracking().Where(x => x.EndedOn == null || x.EndedOn >= from).ToListAsync(ct);
            var active = rows.Where(x => x.EndedOn is null && x.StartedOn <= today).ToList();

            var list = new List<SupportMonthDto>();
            for (var m = from; m <= today; m = m.AddMonths(1))
            {
                var end = m.AddMonths(1).AddDays(-1);
                if (end > today) end = today;
                var on = rows.Where(x => x.StartedOn <= end && (x.EndedOn is null || x.EndedOn > end)).ToList();
                list.Add(new SupportMonthDto($"{m:yyyy-MM}", on.Count,
                    rows.Count(x => x.StartedOn >= m && x.StartedOn <= end), rows.Count(x => x.EndedOn >= m && x.EndedOn <= end), on.Sum(x => x.AmountCents)));
            }

            // Namen nur bei Zustimmung (UserId) oder Eintrag der Verwaltung; anonyme Meldungen erscheinen nur in den Zahlen.
            var ids = rows.Where(x => x.UserId is not null).Select(x => x.UserId!.Value).Distinct().ToList();
            var names = await db.Users.AsNoTracking().Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.DisplayName, ct);
            var people = rows.Where(x => x.Source == "admin" || (x.UserId is { } u && names.ContainsKey(u)))
                .Select(x => new SupporterDto(x.Source == "admin" ? x.Id : null, x.Source,
                    x.Source == "admin" ? (string.IsNullOrWhiteSpace(x.Label) ? "" : x.Label) : names[x.UserId!.Value],
                    x.AmountCents, x.Via, x.StartedOn, x.EndedOn))
                .OrderBy(x => x.EndedOn is not null).ThenByDescending(x => x.StartedOn).ToList();

            var sum = active.Sum(x => x.AmountCents);
            return Results.Ok(new SupportReportDto(active.Count, sum, active.Count == 0 ? 0 : sum / active.Count,
                active.Count(x => x.Source == "app"), active.Count(x => x.Source == "admin"),
                active.Count(x => x.Source == "app" && x.UserId is null),
                active.GroupBy(x => x.Via).ToDictionary(g => g.Key, g => g.Count()), list, people));
        });

        cash.MapPost("/support", async (SupporterInput r, AppDb db, TimeProvider time, CancellationToken ct) =>
        {
            if (ValidateAdmin(r, Usage.Today(time)) is { } bad) return bad;
            var row = new SupportPledge { Id = Guid.NewGuid(), Source = "admin" };
            Apply(row, r, time);
            db.SupportPledges.Add(row);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { id = row.Id });
        });

        cash.MapPut("/support/{id:guid}", async (Guid id, SupporterInput r, AppDb db, TimeProvider time, CancellationToken ct) =>
        {
            var row = await db.SupportPledges.FirstOrDefaultAsync(x => x.Id == id && x.Source == "admin", ct);
            if (row is null) return Results.NotFound();
            if (ValidateAdmin(r, Usage.Today(time)) is { } bad) return bad;
            Apply(row, r, time);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        cash.MapDelete("/support/{id:guid}", async (Guid id, AppDb db, CancellationToken ct) =>
        {
            var n = await db.SupportPledges.Where(x => x.Id == id && x.Source == "admin").ExecuteDeleteAsync(ct);
            return n == 0 ? Results.NotFound() : Results.NoContent();
        });
    }

    static IResult? Validate(int cents, string? via, HashSet<string> vias)
    {
        if (cents is < MinCents or > MaxCents) return Results.ValidationProblem(AuthEndpoints.Err("amountCents", "Der Betrag muss zwischen 1,99 € und 1.000 € im Monat liegen."));
        if (via is null || !vias.Contains(via)) return Results.ValidationProblem(AuthEndpoints.Err("via", "Unbekannter Zahlungsweg."));
        return null;
    }

    static IResult? ValidateAdmin(SupporterInput r, DateOnly today)
    {
        if (Validate(r.AmountCents, r.Via, AdminVias) is { } bad) return bad;
        if (r.StartedOn > today) return Results.ValidationProblem(AuthEndpoints.Err("startedOn", "Der Beginn darf nicht in der Zukunft liegen."));
        if (r.EndedOn is { } e && (e < r.StartedOn || e > today)) return Results.ValidationProblem(AuthEndpoints.Err("endedOn", "Das Ende muss zwischen Beginn und heute liegen."));
        if (r.Label is { Length: > 80 }) return Results.ValidationProblem(AuthEndpoints.Err("label", "Höchstens 80 Zeichen."));
        return null;
    }

    static void Apply(SupportPledge row, SupporterInput r, TimeProvider time)
    {
        row.AmountCents = r.AmountCents;
        row.Via = r.Via!;
        row.StartedOn = r.StartedOn;
        row.EndedOn = r.EndedOn;
        row.Label = string.IsNullOrWhiteSpace(r.Label) ? null : r.Label.Trim();
        row.UpdatedAt = time.GetUtcNow();
    }

    /// <summary>Beendete Meldungen werden nach 25 Monaten gelöscht.</summary>
    static Task CleanupAsync(AppDb db, DateOnly today, CancellationToken ct)
    {
        var cutoff = today.AddMonths(-KeepMonths);
        return db.SupportPledges.Where(x => x.EndedOn != null && x.EndedOn < cutoff).ExecuteDeleteAsync(ct);
    }
}
