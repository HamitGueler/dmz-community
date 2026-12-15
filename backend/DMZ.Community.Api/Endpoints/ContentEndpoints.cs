using System.Globalization;
using System.Security.Claims;
using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace DMZ.Community.Api.Endpoints;

/// <summary>Öffentliche Inhalte. Sichtbarkeit wird hier serverseitig entschieden, nie in der App.</summary>
public static class ContentEndpoints
{
    /// <summary>Darf der Betrachter Mitglieder-Inhalte sehen? Nur angemeldete, aktive Mitglieder.</summary>
    public static async Task<bool> SeesMembersContentAsync(ClaimsPrincipal p, AppDb db)
    {
        var id = p.UserId();
        return id is not null && await db.Users.AsNoTracking().AnyAsync(u => u.Id == id && u.Status == MemberStatus.Active);
    }

    /// <summary>Schlüssel für Reaktionen: aktives Mitglied "u:ID", sonst "d:Geräte-ID" aus dem Header; null, wenn keine gültige Geräte-ID da ist.</summary>
    public static string? ActorOf(ClaimsPrincipal p, HttpRequest req, bool active)
    {
        if (active && p.UserId() is { } uid) return "u:" + uid;
        var dev = req.Headers["X-Device-Id"].ToString();
        return dev.Length is >= 16 and <= 64 && dev.All(c => char.IsAsciiLetterOrDigit(c) || c == '-') ? "d:" + dev : null;
    }

    public static IQueryable<Post> VisibleTo(this IQueryable<Post> q, bool members) =>
        members ? q : q.Where(p => p.Visibility == Visibility.Public);

    public static async Task<List<PostDto>> ToDtosAsync(AppDb db, List<Post> posts, string? actor)
    {
        var ids = posts.Select(p => p.Id).ToList();
        var counts = await db.Reactions.Where(r => ids.Contains(r.PostId)).GroupBy(r => r.PostId)
            .Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N);
        var mine = actor is null ? new HashSet<Guid>()
            : (await db.Reactions.Where(r => r.Actor == actor && ids.Contains(r.PostId)).Select(r => r.PostId).ToListAsync()).ToHashSet();
        return posts.Select(p => p.ToDto(counts.GetValueOrDefault(p.Id), mine.Contains(p.Id))).ToList();
    }

    public static PostDto ToDto(this Post p, int reactions = 0, bool reacted = false) =>
        new(p.Id, p.Kind, p.Title, p.Body, p.Visibility, p.PublishedAt, p.StartsAt, p.EndsAt, p.Place, p.Category, p.Version, reactions, reacted);

    public static CampaignDto ToDto(this Campaign c, long raisedCents = 0, int donorCount = 0) =>
        new(c.Id, c.Title, c.Description, c.GoalCents, raisedCents, donorCount, c.EndsAt, c.Active, c.Version);

    public static DonationDto ToDto(this Donation d) => new(d.Id, d.CampaignId, d.AmountCents, d.DonatedAt, d.Note);

    /// <summary>Stand und Anzahl der Spenden pro Aktion aus den erfassten Einzelspenden.</summary>
    public static async Task<List<CampaignDto>> ToDtosAsync(AppDb db, List<Campaign> campaigns)
    {
        var ids = campaigns.Select(c => c.Id).ToList();
        var sums = (await db.Donations.AsNoTracking().Where(d => d.CampaignId != null && ids.Contains(d.CampaignId.Value))
            .GroupBy(d => d.CampaignId!.Value).Select(g => new { g.Key, Sum = g.Sum(d => d.AmountCents), N = g.Count() }).ToListAsync())
            .ToDictionary(x => x.Key);
        return campaigns.Select(c => sums.TryGetValue(c.Id, out var s) ? c.ToDto(s.Sum, s.N) : c.ToDto()).ToList();
    }

    public static void MapContentEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api");

        g.MapGet("/posts", async (ClaimsPrincipal p, HttpRequest req, AppDb db, int? take, DateTimeOffset? before) =>
        {
            var members = await SeesMembersContentAsync(p, db);
            var q = db.Posts.AsNoTracking().VisibleTo(members);
            if (before is not null) q = q.Where(x => x.PublishedAt < before);
            var list = await q.OrderByDescending(x => x.PublishedAt).Take(Math.Clamp(take ?? 30, 1, 100)).ToListAsync();
            return Results.Ok(await ToDtosAsync(db, list, ActorOf(p, req, members)));
        });

        // Kalender: Termine eines Zeitraums, aufsteigend nach Beginn.
        g.MapGet("/events", async (ClaimsPrincipal p, HttpRequest req, AppDb db, DateTimeOffset? from, DateTimeOffset? to) =>
        {
            var members = await SeesMembersContentAsync(p, db);
            var q = db.Posts.AsNoTracking().VisibleTo(members).Where(x => x.Kind == PostKind.Event && x.StartsAt != null);
            if (from is not null) q = q.Where(x => x.StartsAt >= from);
            if (to is not null) q = q.Where(x => x.StartsAt < to);
            var list = await q.OrderBy(x => x.StartsAt).Take(200).ToListAsync();
            return Results.Ok(await ToDtosAsync(db, list, ActorOf(p, req, members)));
        });

        // „Zusagen“ bei Terminen und „Mabruk“ bei Familienbeiträgen: Umschalter, ohne Anmeldung nutzbar.
        // Aktive Mitglieder zählen mit ihrem Konto, Gäste mit einer anonymen Geräte-ID (Header X-Device-Id) und nur bei öffentlichen Beiträgen.
        g.MapPost("/posts/{id:guid}/reaction", async (Guid id, ClaimsPrincipal p, HttpRequest req, AppDb db) =>
        {
            var members = await SeesMembersContentAsync(p, db);
            var actor = ActorOf(p, req, members);
            if (actor is null) return Results.ValidationProblem(AuthEndpoints.Err("device", "Geräte-ID fehlt oder ist ungültig."));
            if (!await db.Posts.VisibleTo(members).AnyAsync(x => x.Id == id)) return Results.NotFound();
            var existing = await db.Reactions.FindAsync(id, actor);
            if (existing is null) db.Reactions.Add(new Reaction { PostId = id, Actor = actor });
            else db.Reactions.Remove(existing);
            await db.SaveChangesAsync();
            return Results.Ok(new { reacted = existing is null, count = await db.Reactions.CountAsync(r => r.PostId == id) });
        }).RequireRateLimiting(AuthSetup.ReactionRateLimit);

        g.MapGet("/campaigns", async (AppDb db) =>
            Results.Ok(await ToDtosAsync(db, await db.Campaigns.AsNoTracking().Where(c => c.Active).OrderBy(c => c.EndsAt == null).ThenBy(c => c.EndsAt).ToListAsync())));

        g.MapGet("/prayer-times", (string? date, double? lat, double? lon) =>
        {
            var d = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Europe/Berlin")).DateTime);
            if (date is not null && !DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out d))
                return Results.ValidationProblem(AuthEndpoints.Err("date", "Datum als JJJJ-MM-TT angeben."));
            if ((lat is null) != (lon is null) || (lat is { } la && lon is { } lo && !PrayerTimes.IsInBerlinArea(la, lo)))
                return Results.ValidationProblem(AuthEndpoints.Err("lat", "Standort (lat und lon) muss im Raum Berlin liegen."));
            return Results.Ok(lat is { } y && lon is { } x ? PrayerTimes.For(d, y, x) : PrayerTimes.For(d));
        });

        // Besondere Tage (Weiße Tage, Aschura, Ramadan, Feste …) für einen Zeitraum von höchstens 400 Tagen.
        g.MapGet("/special-days", (string? from, string? to) =>
        {
            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Europe/Berlin")).DateTime);
            DateOnly f = today, t = today.AddDays(60);
            if (from is not null && !DateOnly.TryParseExact(from, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out f))
                return Results.ValidationProblem(AuthEndpoints.Err("from", "Datum als JJJJ-MM-TT angeben."));
            if (to is not null && !DateOnly.TryParseExact(to, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out t))
                return Results.ValidationProblem(AuthEndpoints.Err("to", "Datum als JJJJ-MM-TT angeben."));
            if (from is not null && to is null) t = f.AddDays(60);
            if (t < f || t.DayNumber - f.DayNumber > 400) return Results.ValidationProblem(AuthEndpoints.Err("to", "Der Zeitraum darf höchstens 400 Tage umfassen."));
            return Results.Ok(SpecialDays.Between(f, t));
        });

        g.MapGet("/info", (IOptions<InfoOptions> o) =>
        {
            var i = o.Value;
            return Results.Ok(new InfoDto(i.Name, i.Iban, i.AccountHolder, i.Purpose, i.PaypalUrl, i.Address, i.Contact));
        });

        // Geräte-Token für Push. Mit angemeldetem Konto wird es dem Mitglied zugeordnet (für Mitglieder-Nachrichten).
        g.MapPost("/devices", async (DeviceInput r, ClaimsPrincipal p, AppDb db) =>
        {
            var token = r.Token?.Trim();
            if (string.IsNullOrEmpty(token) || token.Length > 200 || !token.StartsWith("ExponentPushToken[", StringComparison.Ordinal))
                return Results.ValidationProblem(AuthEndpoints.Err("token", "Kein gültiges Push-Token."));
            var d = await db.Devices.FirstOrDefaultAsync(x => x.Token == token);
            if (d is null) db.Devices.Add(d = new PushDevice { Token = token });
            d.UserId = p.UserId();
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }
}

public sealed class InfoOptions
{
    public string Name { get; set; } = "DMZ Gemeinde";
    public string? Iban { get; set; }
    public string? AccountHolder { get; set; }
    public string? Purpose { get; set; }
    public string? PaypalUrl { get; set; }
    public string? Address { get; set; }
    public string? Contact { get; set; }
}
