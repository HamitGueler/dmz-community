using System.Security.Claims;
using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Endpoints;

/// <summary>
/// Umfragen (README, Abschnitt 18). Die Verwaltung (Admin, Redaktion) legt sie an; sichtbar wie Beiträge (öffentlich oder nur aktive Mitglieder).
/// Abstimmen dürfen nur angemeldete, aktive Mitglieder, eine Stimme je Mitglied und Antwort. Das Ergebnis sieht die Verwaltung immer,
/// Teilnehmende nur, wenn die Umfrage es erlaubt und sie abgestimmt haben oder die Umfrage beendet ist.
/// </summary>
public static class PollEndpoints
{
    public const int MinOptions = 2, MaxOptions = 12, MaxQuestion = 200, MaxDescription = 1000, MaxOptionText = 120;

    sealed record Viewer(Guid? Id, bool Active, bool Staff);

    static async Task<Viewer> ViewerAsync(ClaimsPrincipal p, AppDb db)
    {
        var id = p.UserId();
        if (id is null) return new(null, false, false);
        var u = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (u is null || u.Status != MemberStatus.Active) return new(null, false, false);
        return new(u.Id, true, u.Role is UserRole.Admin or UserRole.Editor);
    }

    static IQueryable<Poll> VisibleTo(this IQueryable<Poll> q, bool members) =>
        members ? q.Where(x => !x.Draft) : q.Where(x => !x.Draft && x.Visibility == Visibility.Public);

    static async Task<List<PollDto>> ToDtosAsync(AppDb db, List<Poll> polls, Viewer v, bool admin = false)
    {
        var ids = polls.Select(x => x.Id).ToList();
        var votes = await db.PollVotes.AsNoTracking().Where(x => ids.Contains(x.PollId)).Select(x => new { x.PollId, x.OptionId, x.UserId }).ToListAsync();
        var now = DateTimeOffset.UtcNow;
        return polls.Select(poll =>
        {
            var mine = votes.Where(x => x.PollId == poll.Id && v.Id != null && x.UserId == v.Id).Select(x => x.OptionId).ToList();
            var closed = poll.IsClosed(now);
            var results = admin || v.Staff || (poll.ShowResults && (mine.Count > 0 || closed));
            var options = poll.Options.OrderBy(o => o.Position)
                .Select(o => new PollOptionDto(o.Id, o.Text, results ? votes.Count(x => x.OptionId == o.Id) : null)).ToList();
            int? voters = results ? votes.Where(x => x.PollId == poll.Id).Select(x => x.UserId).Distinct().Count() : null;
            return new PollDto(poll.Id, poll.Question, poll.Description, poll.Visibility, poll.MultipleChoice, poll.ShowResults, poll.ClosesAt, closed,
                poll.PublishedAt, poll.Version, options, voters, mine, v.Active && !closed && !poll.Draft, poll.Draft);
        }).ToList();
    }

    public static void MapPollEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api");

        // Laufende und beendete Umfragen, neueste zuerst.
        g.MapGet("/polls", async (ClaimsPrincipal p, AppDb db) =>
        {
            var v = await ViewerAsync(p, db);
            var list = await db.Polls.AsNoTracking().Include(x => x.Options).VisibleTo(v.Active)
                .OrderByDescending(x => x.PublishedAt).Take(30).ToListAsync();
            return Results.Ok(await ToDtosAsync(db, list, v));
        });

        g.MapGet("/polls/{id:guid}", async (Guid id, ClaimsPrincipal p, AppDb db) =>
        {
            var v = await ViewerAsync(p, db);
            var poll = await db.Polls.AsNoTracking().Include(x => x.Options).VisibleTo(v.Active).FirstOrDefaultAsync(x => x.Id == id);
            return poll is null ? Results.NotFound() : Results.Ok((await ToDtosAsync(db, [poll], v))[0]);
        });

        // Abstimmen oder die eigene Stimme ändern; eine leere Liste nimmt die Stimme zurück.
        g.MapPut("/polls/{id:guid}/vote", async (Guid id, VoteInput r, ClaimsPrincipal p, AppDb db) =>
        {
            var v = await ViewerAsync(p, db);
            if (v.Id is not { } uid)
                return Results.Json(new { title = "Abstimmen können nur angemeldete, aktive Mitglieder." }, statusCode: StatusCodes.Status403Forbidden);
            var poll = await db.Polls.Include(x => x.Options).VisibleTo(true).FirstOrDefaultAsync(x => x.Id == id);
            if (poll is null) return Results.NotFound();
            if (poll.IsClosed(DateTimeOffset.UtcNow)) return Results.Conflict(new { title = "Die Umfrage ist beendet." });
            var chosen = (r.OptionIds ?? []).Distinct().ToList();
            if (chosen.Any(o => poll.Options.All(x => x.Id != o)))
                return Results.ValidationProblem(AuthEndpoints.Err("optionIds", "Diese Antwort gibt es nicht (mehr). Bitte neu laden."));
            if (!poll.MultipleChoice && chosen.Count > 1)
                return Results.ValidationProblem(AuthEndpoints.Err("optionIds", "Bei dieser Umfrage ist nur eine Antwort möglich."));
            await db.PollVotes.Where(x => x.PollId == id && x.UserId == uid).ExecuteDeleteAsync();
            db.PollVotes.AddRange(chosen.Select(o => new PollVote { PollId = id, OptionId = o, UserId = uid }));
            await db.SaveChangesAsync();
            return Results.Ok((await ToDtosAsync(db, [poll], v))[0]);
        }).RequireRateLimiting(AuthSetup.ReactionRateLimit);

        var admin = app.MapGroup("/api/admin").RequireAuthorization(AuthSetup.ContentPolicy);

        admin.MapGet("/polls", async (ClaimsPrincipal p, AppDb db) =>
        {
            var v = await ViewerAsync(p, db);
            var list = await db.Polls.AsNoTracking().Include(x => x.Options).OrderByDescending(x => x.PublishedAt).Take(100).ToListAsync();
            return Results.Ok(await ToDtosAsync(db, list, v, admin: true));
        });

        admin.MapPost("/polls", async (PollInput r, ClaimsPrincipal p, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var poll = new Poll();
            if (await ApplyAsync(poll, r, db) is { } err) return Results.ValidationProblem(err);
            poll.Draft = r.Draft;
            db.Polls.Add(poll);
            await db.SaveChangesAsync(ct);
            if (r.Notify && !poll.Draft) await NotifyAsync(db, push, poll, ct);
            return Results.Created($"/api/admin/polls/{poll.Id}", (await ToDtosAsync(db, [poll], await ViewerAsync(p, db), admin: true))[0]);
        });

        // Ändern; ein Entwurf wird mit Draft=false veröffentlicht (neues Veröffentlichungsdatum, optional Nachricht).
        admin.MapPut("/polls/{id:guid}", async (Guid id, PollInput r, ClaimsPrincipal p, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var poll = await db.Polls.Include(x => x.Options).FirstOrDefaultAsync(x => x.Id == id, ct);
            if (poll is null) return Results.NotFound();
            if (r.Version != poll.Version) return AdminEndpoints.Conflict();
            if (!poll.Draft && r.Draft) return Results.Conflict(new { title = "Eine veröffentlichte Umfrage kann kein Entwurf mehr werden." });
            if (await ApplyAsync(poll, r, db) is { } err) return Results.ValidationProblem(err);
            var publishing = poll.Draft && !r.Draft;
            poll.Draft = r.Draft;
            if (publishing) poll.PublishedAt = DateTimeOffset.UtcNow;
            poll.Version++;
            await db.SaveChangesAsync(ct);
            if (publishing && r.Notify) await NotifyAsync(db, push, poll, ct);
            return Results.Ok((await ToDtosAsync(db, [poll], await ViewerAsync(p, db), admin: true))[0]);
        });

        admin.MapDelete("/polls/{id:guid}", async (Guid id, AppDb db) =>
        {
            var poll = await db.Polls.FindAsync(id);
            if (poll is null) return Results.NotFound();
            db.Polls.Remove(poll);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    static async Task NotifyAsync(AppDb db, IPushSender push, Poll poll, CancellationToken ct)
    {
        var tokens = await PushAudience.TokensAsync(db, poll.Visibility, ct);
        if (tokens.Count > 0) await push.SendAsync(tokens, "Neue Umfrage", poll.Question, new PushLink(poll.Id, "poll", null), ct);
    }

    /// <summary>Prüft und übernimmt die Eingabe. Antworten mit bekannter Id behalten ihre Stimmen; entfernte Antworten verlieren sie.</summary>
    static async Task<Dictionary<string, string[]>?> ApplyAsync(Poll poll, PollInput r, AppDb db)
    {
        if (!Enum.IsDefined(r.Visibility)) return AuthEndpoints.Err("visibility", "Unbekannte Sichtbarkeit.");
        var question = r.Question?.Trim();
        if (string.IsNullOrEmpty(question) || question.Length > MaxQuestion) return AuthEndpoints.Err("question", "Bitte eine Frage eingeben (höchstens 200 Zeichen).");
        var description = string.IsNullOrWhiteSpace(r.Description) ? null : r.Description.Trim();
        if (description is { Length: > MaxDescription }) return AuthEndpoints.Err("description", "Die Erklärung darf höchstens 1000 Zeichen haben.");
        var options = (r.Options ?? []).Select(o => new { o.Id, Text = o.Text?.Trim() ?? "" }).Where(o => o.Text.Length > 0).ToList();
        if (options.Count < MinOptions || options.Count > MaxOptions) return AuthEndpoints.Err("options", "Bitte 2 bis 12 Antworten eingeben.");
        if (options.Any(o => o.Text.Length > MaxOptionText)) return AuthEndpoints.Err("options", "Eine Antwort darf höchstens 120 Zeichen haben.");
        if (options.Select(o => o.Text.ToLowerInvariant()).Distinct().Count() != options.Count) return AuthEndpoints.Err("options", "Jede Antwort darf nur einmal vorkommen.");
        if (options.Any(o => o.Id is { } oid && poll.Options.All(x => x.Id != oid))) return AuthEndpoints.Err("options", "Eine Antwort gehört nicht zu dieser Umfrage. Bitte neu laden.");

        poll.Question = question; poll.Description = description; poll.Visibility = r.Visibility; poll.ShowResults = r.ShowResults;
        poll.ClosesAt = r.ClosesAt?.ToUniversalTime(); poll.Closed = r.Closed;
        var keep = options.Where(o => o.Id is not null).Select(o => o.Id!.Value).ToHashSet();
        foreach (var gone in poll.Options.Where(o => !keep.Contains(o.Id)).ToList()) { poll.Options.Remove(gone); db.PollOptions.Remove(gone); }
        // Wechsel auf Einfachauswahl: Mitglieder mit mehreren Stimmen müssen neu abstimmen.
        if (poll.MultipleChoice && !r.MultipleChoice && poll.Options.Count > 0)
        {
            var multi = await db.PollVotes.Where(x => x.PollId == poll.Id).GroupBy(x => x.UserId).Where(g => g.Count() > 1).Select(g => g.Key).ToListAsync();
            if (multi.Count > 0) db.PollVotes.RemoveRange(await db.PollVotes.Where(x => x.PollId == poll.Id && multi.Contains(x.UserId)).ToListAsync());
        }
        poll.MultipleChoice = r.MultipleChoice;
        for (var i = 0; i < options.Count; i++)
        {
            var o = options[i];
            var existing = o.Id is { } oid ? poll.Options.First(x => x.Id == oid) : null;
            if (existing is null)
            {
                // Neue Antwort ausdrücklich als neu melden: EF hielte sie wegen der gesetzten Guid sonst für eine bestehende Zeile.
                var added = new PollOption { PollId = poll.Id, Text = o.Text, Position = i };
                poll.Options.Add(added);
                if (db.Entry(poll).State != EntityState.Detached && db.Entry(poll).State != EntityState.Added) db.PollOptions.Add(added);
            }
            else { existing.Text = o.Text; existing.Position = i; }
        }
        return null;
    }
}
