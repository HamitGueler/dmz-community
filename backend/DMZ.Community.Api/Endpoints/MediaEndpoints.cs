using System.Security.Claims;
using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Endpoints;

/// <summary>Bilder für Beiträge und Aktionen sowie das Fehlerprotokoll der App.</summary>
public static class MediaEndpoints
{
    const int MaxBytes = 3 * 1024 * 1024;

    /// <summary>Erkennt das Bildformat an den ersten Bytes, nicht am Dateinamen oder der Angabe des Absenders.</summary>
    public static string? Sniff(ReadOnlySpan<byte> b)
    {
        if (b.Length > 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return "image/jpeg";
        if (b.Length > 8 && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) return "image/png";
        if (b.Length > 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        if (b.Length > 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8') return "image/gif";
        return null;
    }

    public static void MapMediaEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/admin/images", async (HttpRequest req, AppDb db, CancellationToken ct) =>
        {
            if (!req.HasFormContentType) return Results.ValidationProblem(AuthEndpoints.Err("file", "Bitte ein Bild hochladen."));
            var form = await req.ReadFormAsync(ct);
            var file = form.Files.FirstOrDefault();
            if (file is null || file.Length == 0) return Results.ValidationProblem(AuthEndpoints.Err("file", "Bitte ein Bild auswählen."));
            if (file.Length > MaxBytes) return Results.ValidationProblem(AuthEndpoints.Err("file", "Das Bild ist größer als 3 MB."));
            await using var ms = new MemoryStream();
            await file.CopyToAsync(ms, ct);
            var data = ms.ToArray();
            var type = Sniff(data);
            if (type is null) return Results.ValidationProblem(AuthEndpoints.Err("file", "Erlaubt sind JPEG, PNG, WebP und GIF."));
            var img = new StoredImage { ContentType = type, Data = data };
            db.Images.Add(img);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/images/{img.Id}", new { id = img.Id });
        }).RequireAuthorization(AuthSetup.ContentPolicy).DisableAntiforgery();

        // Bilder öffentlicher Beiträge und Aktionen sieht jeder; Bilder von Mitglieder-Beiträgen nur aktive Mitglieder und Verwaltung.
        app.MapGet("/api/images/{id:guid}", async (Guid id, ClaimsPrincipal p, AppDb db, CancellationToken ct) =>
        {
            var key = id.ToString();
            var isPublic = await db.Posts.AnyAsync(x => !x.Draft && x.Visibility == Visibility.Public && (x.ImageId == id || (x.Details != null && x.Details.Contains(key))), ct)
                || await db.Campaigns.AnyAsync(x => x.Active && (x.ImageId == id || (x.Details != null && x.Details.Contains(key))), ct);
            if (!isPublic && !await ContentEndpoints.SeesMembersContentAsync(p, db)) return Results.NotFound();
            var img = await db.Images.AsNoTracking().FirstOrDefaultAsync(i => i.Id == id, ct);
            if (img is null) return Results.NotFound();
            return Results.File(img.Data, img.ContentType, lastModified: img.CreatedAt, enableRangeProcessing: false);
        });

        // Fehler der App melden (ohne Anmeldung, begrenzt auf 20 je Minute und Adresse); die Verwaltung sieht sie im Fehlerprotokoll.
        app.MapPost("/api/client-errors", async (ClientErrorInput r, AppDb db, CancellationToken ct) =>
        {
            var msg = r.Message?.Trim();
            if (string.IsNullOrEmpty(msg)) return Results.ValidationProblem(AuthEndpoints.Err("message", "Die Meldung fehlt."));
            db.Errors.Add(new ErrorEntry { Source = "app", Message = Cut(msg, 500)!, Detail = Cut(r.Detail, 4000), Where = Cut(r.Screen, 200) });
            await db.SaveChangesAsync(ct);
            // Die letzten 500 Einträge genügen; ältere werden entfernt.
            var count = await db.Errors.CountAsync(ct);
            if (count > 500)
            {
                var old = (await db.Errors.Select(e => new { e.Id, e.At }).ToListAsync(ct)).OrderBy(e => e.At).Take(count - 500).Select(e => e.Id).ToList();
                await db.Errors.Where(e => old.Contains(e.Id)).ExecuteDeleteAsync(ct);
            }
            return Results.NoContent();
        }).RequireRateLimiting(AuthSetup.ErrorRateLimit);
    }

    static string? Cut(string? s, int max) => string.IsNullOrWhiteSpace(s) ? null : s.Length <= max ? s : s[..max];
}
