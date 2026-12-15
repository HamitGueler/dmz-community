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

    public static IQueryable<Post> VisibleTo(this IQueryable<Post> q, bool members) =>
        members ? q : q.Where(p => p.Visibility == Visibility.Public);

    public static async Task<List<PostDto>> ToDtosAsync(AppDb db, List<Post> posts, Guid? viewer, bool viewerActive)
    {
        var ids = posts.Select(p => p.Id).ToList();
        var counts = await db.Reactions.Where(r => ids.Contains(r.PostId)).GroupBy(r => r.PostId)
            .Select(g => new { g.Key, N = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.N);
        var mine = viewer is null || !viewerActive ? new HashSet<Guid>()
            : (await db.Reactions.Where(r => r.UserId == viewer && ids.Contains(r.PostId)).Select(r => r.PostId).ToListAsync()).ToHashSet();
        return posts.Select(p => p.ToDto(counts.GetValueOrDefault(p.Id), mine.Contains(p.Id))).ToList();
    }

    public static PostDto ToDto(this Post p, int reactions = 0, bool reacted = false) =>
        new(p.Id, p.Kind, p.Title, p.Body, p.Visibility, p.PublishedAt, p.StartsAt, p.EndsAt, p.Place, p.Category, p.Version, reactions, reacted);

    public static CampaignDto ToDto(this Campaign c) =>
        new(c.Id, c.Title, c.Description, c.GoalCents, c.RaisedCents, c.DonorCount, c.EndsAt, c.Active, c.Version);

    public static void MapContentEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api");

        g.MapGet("/posts", async (ClaimsPrincipal p, AppDb db, int? take, DateTimeOffset? before) =>
        {
            var members = await SeesMembersContentAsync(p, db);
            var q = db.Posts.AsNoTracking().VisibleTo(members);
            if (before is not null) q = q.Where(x => x.PublishedAt < before);
            var list = await q.OrderByDescending(x => x.PublishedAt).Take(Math.Clamp(take ?? 30, 1, 100)).ToListAsync();
            return Results.Ok(await ToDtosAsync(db, list, p.UserId(), members));
        });

        // Kalender: Termine eines Zeitraums, aufsteigend nach Beginn.
        g.MapGet("/events", async (ClaimsPrincipal p, AppDb db, DateTimeOffset? from, DateTimeOffset? to) =>
        {
            var members = await SeesMembersContentAsync(p, db);
            var q = db.Posts.AsNoTracking().VisibleTo(members).Where(x => x.Kind == PostKind.Event && x.StartsAt != null);
            if (from is not null) q = q.Where(x => x.StartsAt >= from);
            if (to is not null) q = q.Where(x => x.StartsAt < to);
            var list = await q.OrderBy(x => x.StartsAt).Take(200).ToListAsync();
            return Results.Ok(await ToDtosAsync(db, list, p.UserId(), members));
        });

        // „Zusagen“ bei Terminen und „Mabruk“ bei Familienbeiträgen: nur aktive Mitglieder, Umschalter.
        g.MapPost("/posts/{id:guid}/reaction", async (Guid id, ClaimsPrincipal p, AppDb db) =>
        {
            var uid = p.UserId()!.Value;
            if (!await db.Posts.AnyAsync(x => x.Id == id)) return Results.NotFound();
            var existing = await db.Reactions.FindAsync(id, uid);
            if (existing is null) db.Reactions.Add(new Reaction { PostId = id, UserId = uid });
            else db.Reactions.Remove(existing);
            await db.SaveChangesAsync();
            return Results.Ok(new { reacted = existing is null, count = await db.Reactions.CountAsync(r => r.PostId == id) });
        }).RequireAuthorization(AuthSetup.ActiveMemberPolicy);

        g.MapGet("/campaigns", async (AppDb db) =>
            Results.Ok((await db.Campaigns.AsNoTracking().Where(c => c.Active).OrderBy(c => c.EndsAt == null).ThenBy(c => c.EndsAt).ToListAsync())
                .Select(c => c.ToDto())));

        g.MapGet("/prayer-times", (string? date) =>
        {
            var d = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Europe/Berlin")).DateTime);
            if (date is not null && !DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out d))
                return Results.ValidationProblem(AuthEndpoints.Err("date", "Datum als JJJJ-MM-TT angeben."));
            return Results.Ok(PrayerTimes.For(d));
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
