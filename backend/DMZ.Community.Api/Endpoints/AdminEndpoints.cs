using System.Security.Claims;
using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Endpoints;

/// <summary>
/// Verwaltung (README, Abschnitt 6). Rollen: Admin darf alles; Redaktion (Editor) Beiträge, Termine, Aktionen und Bilder;
/// Kasse (Treasurer) Spenden erfassen. Mitglieder, Rollen und Fehlerprotokoll nur Admins.
/// </summary>
public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var admin = app.MapGroup("/api/admin").RequireAuthorization(AuthSetup.AdminPolicy);
        var g = app.MapGroup("/api/admin").RequireAuthorization(AuthSetup.ContentPolicy);
        var cash = app.MapGroup("/api/admin").RequireAuthorization(AuthSetup.CashPolicy);
        var staff = app.MapGroup("/api/admin").RequireAuthorization(AuthSetup.StaffPolicy);

        staff.MapGet("/summary", async (AppDb db) => Results.Ok(new SummaryDto(
            await db.Users.CountAsync(u => u.Status == MemberStatus.Active),
            await db.Users.CountAsync(u => u.Status == MemberStatus.Pending),
            await db.Posts.CountAsync(p => !p.Draft), await db.Campaigns.CountAsync(c => c.Active))));

        // --- Beiträge und Termine ---
        g.MapGet("/posts", async (AppDb db) =>
            Results.Ok((await db.Posts.AsNoTracking().OrderByDescending(p => p.PublishedAt).Take(100).ToListAsync()).Select(p => p.ToDto())));

        g.MapPost("/posts", async (PostInput r, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var post = new Post();
            if (await Validate(post, r, db) is { } err) return Results.ValidationProblem(err);
            post.Draft = r.Draft;
            db.Posts.Add(post);
            await db.SaveChangesAsync(ct);
            if (r.Notify && !post.Draft) await NotifyAsync(db, push, post, ct);
            return Results.Created($"/api/admin/posts/{post.Id}", post.ToDto());
        });

        // Ändern; ein Entwurf wird mit Draft=false veröffentlicht (neues Veröffentlichungsdatum, optional Nachricht).
        g.MapPut("/posts/{id:guid}", async (Guid id, PostInput r, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var post = await db.Posts.FindAsync([id], ct);
            if (post is null) return Results.NotFound();
            if (r.Version != post.Version) return Conflict();
            if (await Validate(post, r, db) is { } err) return Results.ValidationProblem(err);
            var publishing = post.Draft && !r.Draft;
            post.Draft = r.Draft;
            if (publishing) post.PublishedAt = DateTimeOffset.UtcNow;
            post.Version++;
            await db.SaveChangesAsync(ct);
            if (publishing && r.Notify) await NotifyAsync(db, push, post, ct);
            return Results.Ok(post.ToDto());
        });

        g.MapDelete("/posts/{id:guid}", async (Guid id, AppDb db) =>
        {
            var post = await db.Posts.FindAsync(id);
            if (post is null) return Results.NotFound();
            db.Posts.Remove(post);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // --- Erneut anzeigen: Beitrag oder Aktion rückt wieder nach oben, Mitteilung geht erneut raus, nichts wird zurückgesetzt ---
        g.MapPost("/posts/{id:guid}/republish", async (Guid id, RepublishInput? r, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var post = await db.Posts.FindAsync([id], ct);
            if (post is null) return Results.NotFound();
            if (post.Draft) return Results.Conflict(new { title = "Ein Entwurf ist noch nicht veröffentlicht." });
            await Repeat.RepublishAsync(db, push, post, r?.Notify ?? true, DateTimeOffset.UtcNow, ct);
            return Results.Ok(post.ToDto());
        });

        g.MapPost("/campaigns/{id:guid}/republish", async (Guid id, RepublishInput? r, AppDb db, IPushSender push, CancellationToken ct) =>
        {
            var c = await db.Campaigns.FindAsync([id], ct);
            if (c is null) return Results.NotFound();
            await Repeat.RepublishAsync(db, push, c, r?.Notify ?? true, DateTimeOffset.UtcNow, ct);
            return Results.Ok((await ContentEndpoints.ToDtosAsync(db, [c]))[0]);
        });

        // --- Spendenaktionen ---
        staff.MapGet("/campaigns", async (AppDb db) =>
            Results.Ok(await ContentEndpoints.ToDtosAsync(db, await db.Campaigns.AsNoTracking().OrderByDescending(c => c.Active).ThenBy(c => c.Title).ToListAsync())));

        g.MapPost("/campaigns", async (CampaignInput r, AppDb db) =>
        {
            var c = new Campaign();
            if (await Validate(c, r, db) is { } err) return Results.ValidationProblem(err);
            db.Campaigns.Add(c);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/campaigns/{c.Id}", (await ContentEndpoints.ToDtosAsync(db, [c]))[0]);
        });

        g.MapPut("/campaigns/{id:guid}", async (Guid id, CampaignInput r, AppDb db) =>
        {
            var c = await db.Campaigns.FindAsync(id);
            if (c is null) return Results.NotFound();
            if (r.Version != c.Version) return Conflict();
            if (await Validate(c, r, db) is { } err) return Results.ValidationProblem(err);
            c.Version++;
            await db.SaveChangesAsync();
            return Results.Ok((await ContentEndpoints.ToDtosAsync(db, [c]))[0]);
        });

        g.MapDelete("/campaigns/{id:guid}", async (Guid id, AppDb db) =>
        {
            var c = await db.Campaigns.FindAsync(id);
            if (c is null) return Results.NotFound();
            db.Campaigns.Remove(c);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // --- Einzelspenden (für späteren Import): werden zum eingetragenen Stand der Aktion addiert ---
        cash.MapGet("/donations", async (AppDb db, Guid? campaignId, bool? general) =>
        {
            var q = db.Donations.AsNoTracking().AsQueryable();
            if (campaignId is not null) q = q.Where(d => d.CampaignId == campaignId);
            else if (general == true) q = q.Where(d => d.CampaignId == null);
            return Results.Ok((await q.OrderByDescending(d => d.DonatedAt).Take(200).ToListAsync()).Select(d => d.ToDto()));
        });

        cash.MapPost("/donations", async (DonationInput r, AppDb db) =>
        {
            if (r.AmountCents <= 0 || r.AmountCents > 100_000_000_00) return Results.ValidationProblem(AuthEndpoints.Err("amountCents", "Bitte einen Betrag über 0 € eingeben."));
            if (r.CampaignId is { } cid && !await db.Campaigns.AnyAsync(c => c.Id == cid)) return Results.ValidationProblem(AuthEndpoints.Err("campaignId", "Diese Spendenaktion gibt es nicht."));
            var note = Blank(r.Note);
            if (note is { Length: > 200 }) return Results.ValidationProblem(AuthEndpoints.Err("note", "Die Notiz darf höchstens 200 Zeichen haben."));
            var d = new Donation { CampaignId = r.CampaignId, AmountCents = r.AmountCents, DonatedAt = r.DonatedAt ?? DateTimeOffset.UtcNow, Note = note };
            db.Donations.Add(d);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/donations/{d.Id}", d.ToDto());
        });

        cash.MapDelete("/donations/{id:guid}", async (Guid id, AppDb db) =>
        {
            var d = await db.Donations.FindAsync(id);
            if (d is null) return Results.NotFound();
            db.Donations.Remove(d);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // --- Fehlerprotokoll (nur Admins) ---
        admin.MapGet("/errors", async (AppDb db) =>
            Results.Ok((await db.Errors.AsNoTracking().ToListAsync()).OrderByDescending(e => e.At).Take(200).Select(e => new ErrorDto(e.Id, e.At, e.Source, e.Message, e.Detail, e.Where))));
        admin.MapDelete("/errors", async (AppDb db) => { await db.Errors.ExecuteDeleteAsync(); return Results.NoContent(); });

        // --- Mitglieder: Freischalten, Sperren, Rollen ---
        admin.MapGet("/members", async (AppDb db, MemberStatus? status) =>
        {
            var q = db.Users.AsNoTracking().AsQueryable();
            if (status is not null) q = q.Where(u => u.Status == status);
            var list = await q.OrderBy(u => u.Status).ThenByDescending(u => u.CreatedAt).Take(500).ToListAsync();
            return Results.Ok(list.Select(u => new MemberDto(u.Id, u.Email, u.DisplayName, u.Role, u.Status, u.CreatedAt)));
        });

        admin.MapPost("/members/{id:guid}/status", async (Guid id, StatusInput r, ClaimsPrincipal p, AppDb db) =>
        {
            if (id == p.UserId()) return Results.Conflict(new { title = "Das eigene Konto lässt sich hier nicht ändern." });
            var u = await db.Users.FindAsync(id);
            if (u is null) return Results.NotFound();
            u.Status = r.Status;
            await db.SaveChangesAsync();
            return Results.Ok(u.ToDto());
        });

        admin.MapPost("/members/{id:guid}/role", async (Guid id, RoleInput r, ClaimsPrincipal p, AppDb db) =>
        {
            if (id == p.UserId()) return Results.Conflict(new { title = "Das eigene Konto lässt sich hier nicht ändern." });
            var u = await db.Users.FindAsync(id);
            if (u is null) return Results.NotFound();
            if (r.Role != UserRole.Member && u.Status != MemberStatus.Active)
                return Results.Conflict(new { title = "Nur aktive Mitglieder können eine Rolle in der Verwaltung bekommen." });
            u.Role = r.Role;
            await db.SaveChangesAsync();
            return Results.Ok(u.ToDto());
        });
    }

    static IResult Conflict() => Results.Json(
        new { title = "Der Eintrag wurde inzwischen geändert. Bitte neu laden." }, statusCode: StatusCodes.Status409Conflict);

    static async Task<Dictionary<string, string[]>?> Validate(Post p, PostInput r, AppDb db) => Apply(p, r) ?? await Rich.ApplyAsync(p, r.Rich, db);
    static async Task<Dictionary<string, string[]>?> Validate(Campaign c, CampaignInput r, AppDb db) => Apply(c, r) ?? await Rich.ApplyAsync(c, r.Rich, db);

    static async Task NotifyAsync(AppDb db, IPushSender push, Post post, CancellationToken ct)
    {
        var tokens = await PushAudience.TokensAsync(db, post.Visibility, ct);
        if (tokens.Count > 0) await push.SendAsync(tokens, post.Title, Preview(post.Body), PushLink.For(post), ct);
    }

    static string Preview(string body) => body.Length <= 120 ? body : body[..117] + "…";

    static Dictionary<string, string[]>? Apply(Post post, PostInput r)
    {
        var title = r.Title?.Trim();
        if (string.IsNullOrEmpty(title) || title.Length > 200) return AuthEndpoints.Err("title", "Bitte einen Titel eingeben (höchstens 200 Zeichen).");
        if ((r.Body?.Length ?? 0) > 4000) return AuthEndpoints.Err("body", "Der Text ist zu lang (höchstens 4000 Zeichen).");
        if (r.Kind == PostKind.Event && r.StartsAt is null) return AuthEndpoints.Err("startsAt", "Ein Termin braucht einen Beginn.");
        if (r.EndsAt is not null && r.StartsAt is not null && r.EndsAt < r.StartsAt) return AuthEndpoints.Err("endsAt", "Das Ende liegt vor dem Beginn.");
        post.Kind = r.Kind; post.Title = title; post.Body = r.Body?.Trim() ?? ""; post.Visibility = r.Visibility;
        post.Place = Blank(r.Place); post.Category = Blank(r.Category);
        // Nur Termine tragen Zeiten.
        post.StartsAt = r.Kind == PostKind.Event ? r.StartsAt : null;
        post.EndsAt = r.Kind == PostKind.Event ? r.EndsAt : null;
        return null;
    }

    static Dictionary<string, string[]>? Apply(Campaign c, CampaignInput r)
    {
        var title = r.Title?.Trim();
        if (string.IsNullOrEmpty(title) || title.Length > 200) return AuthEndpoints.Err("title", "Bitte einen Titel eingeben (höchstens 200 Zeichen).");
        if (r.GoalCents <= 0) return AuthEndpoints.Err("goalCents", "Das Ziel muss größer als 0 sein.");
        if (r.RaisedCents is < 0 or > 100_000_000_000) return AuthEndpoints.Err("raisedCents", "Bitte bei „Bisher gesammelt“ einen Betrag ab 0 € eingeben.");
        if (r.DonorCount is < 0 or > 10_000_000) return AuthEndpoints.Err("donorCount", "Bitte bei „Anzahl Spenden“ eine Zahl ab 0 eingeben.");
        // Eingetragener Stand: null lässt ihn unverändert (beim Anlegen 0); jede echte Änderung setzt das Datum.
        var raised = r.RaisedCents ?? c.ReportedRaisedCents;
        var donors = r.DonorCount ?? c.ReportedDonorCount;
        if (raised != c.ReportedRaisedCents || donors != c.ReportedDonorCount) c.ReportedAt = DateTimeOffset.UtcNow;
        c.ReportedRaisedCents = raised; c.ReportedDonorCount = donors;
        c.Title = title; c.Description = Blank(r.Description); c.GoalCents = r.GoalCents; c.EndsAt = r.EndsAt; c.Active = r.Active;
        return null;
    }

    static string? Blank(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
