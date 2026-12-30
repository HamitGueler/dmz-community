using System.Security.Claims;
using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Endpoints;

/// <summary>
/// Gemeinde-Challenges (README, Abschnitt 19). Die Verwaltung legt Ziel, Einheit und Zeitraum an (auch als Entwurf); sichtbar wie Beiträge.
/// Beitragen dürfen nur angemeldete, aktive Mitglieder, solange die Challenge läuft: eine Zahl eintragen, beliebig oft, den eigenen
/// letzten Eintrag ändern oder zurücknehmen. Ausgeliefert wird nur der Gesamtstand und die Zahl der Teilnehmenden, nie Namen oder Ranglisten.
/// </summary>
public static class ChallengeEndpoints
{
    public const int MaxTitle = 120, MaxDescription = 1000, MaxUnit = 30, MaxEntry = 10_000, MaxDays = 366;
    public const long MaxGoal = 10_000_000;

    sealed record Viewer(Guid? Id, bool Active);

    static async Task<Viewer> ViewerAsync(ClaimsPrincipal p, AppDb db)
    {
        var id = p.UserId();
        if (id is null) return new(null, false);
        var u = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        return u is null || u.Status != MemberStatus.Active ? new(null, false) : new(u.Id, true);
    }

    static IQueryable<Challenge> VisibleTo(this IQueryable<Challenge> q, bool members) =>
        (members ? q : q.Where(x => x.Visibility == Visibility.Public)).Where(x => !x.Draft);

    public static string StateOf(Challenge c, DateTimeOffset now) => now < c.StartsAt ? "upcoming" : now < c.EndsAt ? "running" : "ended";

    static async Task<List<ChallengeDto>> ToDtosAsync(AppDb db, List<Challenge> list, Viewer v)
    {
        var ids = list.Select(x => x.Id).ToList();
        var entries = await db.ChallengeEntries.AsNoTracking().Where(x => ids.Contains(x.ChallengeId))
            .Select(x => new { x.Id, x.ChallengeId, x.UserId, x.Amount, x.At }).ToListAsync();
        var now = DateTimeOffset.UtcNow;
        return list.Select(c =>
        {
            var own = entries.Where(x => x.ChallengeId == c.Id).ToList();
            var mine = v.Id is { } uid ? own.Where(x => x.UserId == uid).ToList() : [];
            var last = mine.OrderByDescending(x => x.At).FirstOrDefault();
            var state = StateOf(c, now);
            return new ChallengeDto(c.Id, c.Title, c.Description, c.Unit, c.Goal, own.Sum(x => (long)x.Amount), own.Select(x => x.UserId).Distinct().Count(),
                c.StartsAt, c.EndsAt, c.Visibility, c.Counter, c.NotifyOnGoal, c.GoalReachedAt, c.Draft, c.PublishedAt, c.Version, state,
                mine.Sum(x => (long)x.Amount), last is null ? null : new ChallengeEntryDto(last.Id, last.Amount, last.At), v.Active && !c.Draft && state == "running");
        }).ToList();
    }

    static IResult Forbidden() => Results.Json(new { title = "Mitmachen können nur angemeldete, aktive Mitglieder." }, statusCode: StatusCodes.Status403Forbidden);
    static IResult NotRunning(Challenge c) => Results.Conflict(new { title = DateTimeOffset.UtcNow < c.StartsAt ? "Die Challenge hat noch nicht begonnen." : "Die Challenge ist beendet." });
    static Dictionary<string, string[]>? AmountError(int amount) =>
        amount is < 1 or > MaxEntry ? AuthEndpoints.Err("amount", "Bitte eine Zahl von 1 bis 10.000 eintragen.") : null;

    public static void MapChallengeEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api");

        // Zeitliche Vergleiche im Speicher (SQLite speichert DateTimeOffset als Ticks); es sind nur wenige Einträge.
        g.MapGet("/challenges", async (ClaimsPrincipal p, AppDb db) =>
        {
            var v = await ViewerAsync(p, db);
            var list = await db.Challenges.AsNoTracking().VisibleTo(v.Active).OrderByDescending(x => x.PublishedAt).Take(30).ToListAsync();
            return Results.Ok(await ToDtosAsync(db, list, v));
        });

        g.MapGet("/challenges/{id:guid}", async (Guid id, ClaimsPrincipal p, AppDb db) =>
        {
            var v = await ViewerAsync(p, db);
            var c = await db.Challenges.AsNoTracking().VisibleTo(v.Active).FirstOrDefaultAsync(x => x.Id == id);
            return c is null ? Results.NotFound() : Results.Ok((await ToDtosAsync(db, [c], v))[0]);
        });

        // Eigenen Beitrag eintragen (z. B. 5 Seiten); beliebig oft hintereinander.
        g.MapPost("/challenges/{id:guid}/entries", async (Guid id, EntryInput r, ClaimsPrincipal p, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var v = await ViewerAsync(p, db);
            if (v.Id is not { } uid) return Forbidden();
            var c = await db.Challenges.VisibleTo(true).FirstOrDefaultAsync(x => x.Id == id, ct);
            if (c is null) return Results.NotFound();
            if (!c.IsRunning(DateTimeOffset.UtcNow)) return NotRunning(c);
            if (AmountError(r.Amount) is { } err) return Results.ValidationProblem(err);
            db.ChallengeEntries.Add(new ChallengeEntry { ChallengeId = id, UserId = uid, Amount = r.Amount });
            await db.SaveChangesAsync(ct);
            await MarkGoalAsync(db, push, c, ct);
            return Results.Ok((await ToDtosAsync(db, [c], v))[0]);
        }).RequireRateLimiting(AuthSetup.ReactionRateLimit);

        // Eigenen Eintrag korrigieren.
        g.MapPut("/challenges/{id:guid}/entries/{entryId:guid}", async (Guid id, Guid entryId, EntryInput r, ClaimsPrincipal p, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var v = await ViewerAsync(p, db);
            if (v.Id is not { } uid) return Forbidden();
            var c = await db.Challenges.VisibleTo(true).FirstOrDefaultAsync(x => x.Id == id, ct);
            var entry = await db.ChallengeEntries.FirstOrDefaultAsync(x => x.Id == entryId && x.ChallengeId == id && x.UserId == uid, ct);
            if (c is null || entry is null) return Results.NotFound();
            if (!c.IsRunning(DateTimeOffset.UtcNow)) return NotRunning(c);
            if (AmountError(r.Amount) is { } err) return Results.ValidationProblem(err);
            entry.Amount = r.Amount;
            await db.SaveChangesAsync(ct);
            await MarkGoalAsync(db, push, c, ct);
            return Results.Ok((await ToDtosAsync(db, [c], v))[0]);
        }).RequireRateLimiting(AuthSetup.ReactionRateLimit);

        // Eigenen Eintrag zurücknehmen (Rückgängig).
        g.MapDelete("/challenges/{id:guid}/entries/{entryId:guid}", async (Guid id, Guid entryId, ClaimsPrincipal p, AppDb db, CancellationToken ct) =>
        {
            var v = await ViewerAsync(p, db);
            if (v.Id is not { } uid) return Forbidden();
            var c = await db.Challenges.VisibleTo(true).FirstOrDefaultAsync(x => x.Id == id, ct);
            var entry = await db.ChallengeEntries.FirstOrDefaultAsync(x => x.Id == entryId && x.ChallengeId == id && x.UserId == uid, ct);
            if (c is null || entry is null) return Results.NotFound();
            if (!c.IsRunning(DateTimeOffset.UtcNow)) return NotRunning(c);
            db.ChallengeEntries.Remove(entry);
            await db.SaveChangesAsync(ct);
            return Results.Ok((await ToDtosAsync(db, [c], v))[0]);
        }).RequireRateLimiting(AuthSetup.ReactionRateLimit);

        var admin = app.MapGroup("/api/admin").RequireAuthorization(AuthSetup.ContentPolicy);

        admin.MapGet("/challenges", async (ClaimsPrincipal p, AppDb db) =>
        {
            var list = await db.Challenges.AsNoTracking().OrderByDescending(x => x.PublishedAt).Take(100).ToListAsync();
            return Results.Ok(await ToDtosAsync(db, list, await ViewerAsync(p, db)));
        });

        admin.MapPost("/challenges", async (ChallengeInput r, ClaimsPrincipal p, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var c = new Challenge();
            if (Apply(c, r) is { } err) return Results.ValidationProblem(err);
            c.Draft = r.Draft;
            db.Challenges.Add(c);
            await db.SaveChangesAsync(ct);
            if (r.Notify && !c.Draft) await NotifyAsync(db, push, c, "Neue Gemeinde-Challenge", $"{c.Title}: gemeinsam {Grouped(c.Goal)} {c.Unit}", ct);
            return Results.Created($"/api/admin/challenges/{c.Id}", (await ToDtosAsync(db, [c], await ViewerAsync(p, db)))[0]);
        });

        // Ändern; ein Entwurf wird mit Draft=false veröffentlicht (neues Veröffentlichungsdatum, optional Nachricht).
        admin.MapPut("/challenges/{id:guid}", async (Guid id, ChallengeInput r, ClaimsPrincipal p, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var c = await db.Challenges.FirstOrDefaultAsync(x => x.Id == id, ct);
            if (c is null) return Results.NotFound();
            if (r.Version != c.Version) return AdminEndpoints.Conflict();
            if (!c.Draft && r.Draft) return Results.Conflict(new { title = "Eine veröffentlichte Challenge kann kein Entwurf mehr werden." });
            if (Apply(c, r) is { } err) return Results.ValidationProblem(err);
            var publishing = c.Draft && !r.Draft;
            c.Draft = r.Draft;
            if (publishing) c.PublishedAt = DateTimeOffset.UtcNow;
            // Höheres Ziel: Feier und Nachricht wieder möglich, sobald das neue Ziel erreicht ist.
            if (c.GoalReachedAt is not null && await TotalAsync(db, c.Id, ct) < c.Goal) c.GoalReachedAt = null;
            c.Version++;
            await db.SaveChangesAsync(ct);
            if (publishing && r.Notify) await NotifyAsync(db, push, c, "Neue Gemeinde-Challenge", $"{c.Title}: gemeinsam {Grouped(c.Goal)} {c.Unit}", ct);
            return Results.Ok((await ToDtosAsync(db, [c], await ViewerAsync(p, db)))[0]);
        });

        admin.MapDelete("/challenges/{id:guid}", async (Guid id, AppDb db) =>
        {
            var c = await db.Challenges.FindAsync(id);
            if (c is null) return Results.NotFound();
            db.Challenges.Remove(c);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    /// <summary>„10.000“ wie in der App, unabhängig von der Kultur des Servers.</summary>
    public static string Grouped(long n)
    {
        var digits = Math.Abs(n).ToString(System.Globalization.CultureInfo.InvariantCulture);
        var parts = new List<string>();
        for (var end = digits.Length; end > 0; end -= 3) parts.Insert(0, digits[Math.Max(0, end - 3)..end]);
        return (n < 0 ? "-" : "") + string.Join('.', parts);
    }

    static Task<long> TotalAsync(AppDb db, Guid id, CancellationToken ct) =>
        db.ChallengeEntries.Where(x => x.ChallengeId == id).SumAsync(x => (long)x.Amount, ct);

    /// <summary>
    /// Ziel erreicht: Zeitpunkt einmalig setzen (bedingtes Update, damit bei gleichzeitigen Einträgen nur einer die Nachricht auslöst)
    /// und, wenn gewünscht, allen, die die Challenge sehen dürfen, „Mabruk“ schicken.
    /// </summary>
    static async Task MarkGoalAsync(AppDb db, IPushSender push, Challenge c, CancellationToken ct)
    {
        if (c.GoalReachedAt is not null || await TotalAsync(db, c.Id, ct) < c.Goal) return;
        var now = DateTimeOffset.UtcNow;
        var won = await db.Challenges.Where(x => x.Id == c.Id && x.GoalReachedAt == null).ExecuteUpdateAsync(s => s.SetProperty(x => x.GoalReachedAt, now), ct);
        if (won == 0) return;
        c.GoalReachedAt = now;
        if (c.NotifyOnGoal) await NotifyAsync(db, push, c, "Mabruk! Ziel erreicht", $"{c.Title}: {Grouped(c.Goal)} {c.Unit} gemeinsam geschafft.", ct);
    }

    static async Task NotifyAsync(AppDb db, IPushSender push, Challenge c, string title, string body, CancellationToken ct)
    {
        var tokens = await PushAudience.TokensAsync(db, c.Visibility, ct);
        if (tokens.Count > 0) await push.SendAsync(tokens, title, body, new PushLink(c.Id, "challenge", null), ct);
    }

    /// <summary>Prüft und übernimmt die Eingabe. Einträge bleiben bei jeder Änderung erhalten.</summary>
    static Dictionary<string, string[]>? Apply(Challenge c, ChallengeInput r)
    {
        if (!Enum.IsDefined(r.Visibility)) return AuthEndpoints.Err("visibility", "Unbekannte Sichtbarkeit.");
        var title = r.Title?.Trim();
        if (string.IsNullOrEmpty(title) || title.Length > MaxTitle) return AuthEndpoints.Err("title", "Bitte einen Titel eingeben (höchstens 120 Zeichen).");
        var description = string.IsNullOrWhiteSpace(r.Description) ? null : r.Description.Trim();
        if (description is { Length: > MaxDescription }) return AuthEndpoints.Err("description", "Die Beschreibung darf höchstens 1000 Zeichen haben.");
        var unit = r.Unit?.Trim();
        if (string.IsNullOrEmpty(unit) || unit.Length > MaxUnit) return AuthEndpoints.Err("unit", "Bitte eine Einheit eingeben, z. B. Seiten (höchstens 30 Zeichen).");
        if (r.Goal is < 1 or > MaxGoal) return AuthEndpoints.Err("goal", "Bitte ein Ziel von 1 bis 10.000.000 eingeben.");
        var starts = r.StartsAt?.ToUniversalTime() ?? (c.Title == "" ? DateTimeOffset.UtcNow : c.StartsAt);
        if (r.EndsAt <= starts) return AuthEndpoints.Err("endsAt", "Das Ende muss nach dem Beginn liegen.");
        if (r.EndsAt - starts > TimeSpan.FromDays(MaxDays)) return AuthEndpoints.Err("endsAt", "Eine Challenge darf höchstens ein Jahr dauern.");
        c.Title = title; c.Description = description; c.Unit = unit; c.Goal = r.Goal; c.StartsAt = starts; c.EndsAt = r.EndsAt.ToUniversalTime();
        c.Visibility = r.Visibility; c.Counter = r.Counter; c.NotifyOnGoal = r.NotifyOnGoal;
        return null;
    }
}
