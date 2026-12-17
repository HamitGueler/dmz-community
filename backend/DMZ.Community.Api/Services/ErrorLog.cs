using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Services;

/// <summary>
/// Zentrale Fehlerbehandlung. Erwartbare Fälle bekommen eine passende Antwort ohne Eintrag im Fehlerprotokoll:
/// gleichzeitige Änderung (409), fehlerhafte Anfrage (400), vom Aufrufer abgebrochene Anfrage.
/// Alle anderen unbehandelten Fehler kommen ins Fehlerprotokoll der Verwaltung; der Aufrufer bekommt nur eine allgemeine Meldung.
/// </summary>
public sealed class ErrorLogHandler(IServiceScopeFactory scopes, ILogger<ErrorLogHandler> log) : IExceptionHandler
{
    public const string ConflictTitle = "Der Eintrag wurde inzwischen geändert. Bitte neu laden.";

    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        switch (ex)
        {
            case DbUpdateConcurrencyException:
                await WriteAsync(ctx, StatusCodes.Status409Conflict, ConflictTitle, ct);
                return true;
            case BadHttpRequestException bad:
                await WriteAsync(ctx, bad.StatusCode, "Die Anfrage ist ungültig.", ct);
                return true;
            case OperationCanceledException when ctx.RequestAborted.IsCancellationRequested:
                // Die App hat die Anfrage abgebrochen (z. B. Bildschirm verlassen); kein Fehler des Servers.
                log.LogDebug("Anfrage abgebrochen: {Method} {Path}", ctx.Request.Method, ctx.Request.Path);
                ctx.Response.StatusCode = 499;
                return true;
        }

        log.LogError(ex, "Unbehandelter Fehler bei {Method} {Path}", ctx.Request.Method, ctx.Request.Path);
        try
        {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDb>();
            db.Errors.Add(new ErrorEntry { Source = "server", Message = Text.Cut(ex.Message, 500) ?? ex.GetType().Name, Detail = Text.Cut(ex.ToString(), 4000), Where = Text.Cut($"{ctx.Request.Method} {ctx.Request.Path}", 200) });
            await db.SaveChangesAsync(CancellationToken.None);
        }
        catch (Exception inner) { log.LogError(inner, "Fehlerprotokoll nicht beschreibbar"); }
        await WriteAsync(ctx, StatusCodes.Status500InternalServerError, "Das hat nicht geklappt. Bitte später erneut versuchen.", ct);
        return true;
    }

    static async Task WriteAsync(HttpContext ctx, int status, string title, CancellationToken ct)
    {
        ctx.Response.StatusCode = status;
        await ctx.Response.WriteAsJsonAsync(new ProblemDetails { Status = status, Title = title }, ct);
    }
}

/// <summary>Kleine Texthilfen, die mehrere Endpunkte brauchen.</summary>
public static class Text
{
    /// <summary>Leer oder nur Leerzeichen wird null, sonst auf höchstens <paramref name="max"/> Zeichen gekürzt.</summary>
    public static string? Cut(string? s, int max) => string.IsNullOrWhiteSpace(s) ? null : s.Length <= max ? s : s[..max];

    /// <summary>Leer oder nur Leerzeichen wird null, sonst ohne Rand-Leerzeichen.</summary>
    public static string? Blank(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    /// <summary>Vorschau für eine Mitteilung: höchstens 120 Zeichen, sonst mit Auslassungszeichen.</summary>
    public static string Preview(string body) => body.Length <= 120 ? body : body[..117] + "…";
}
