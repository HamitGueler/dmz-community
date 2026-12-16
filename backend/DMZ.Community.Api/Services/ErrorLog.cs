using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace DMZ.Community.Api.Services;

/// <summary>Unbehandelte Fehler des Servers kommen ins Fehlerprotokoll der Verwaltung; der Aufrufer bekommt nur eine allgemeine Meldung.</summary>
public sealed class ErrorLogHandler(IServiceScopeFactory scopes, ILogger<ErrorLogHandler> log) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        log.LogError(ex, "Unbehandelter Fehler bei {Method} {Path}", ctx.Request.Method, ctx.Request.Path);
        try
        {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDb>();
            db.Errors.Add(new ErrorEntry { Source = "server", Message = Cut(ex.Message, 500)!, Detail = Cut(ex.ToString(), 4000), Where = Cut($"{ctx.Request.Method} {ctx.Request.Path}", 200) });
            await db.SaveChangesAsync(CancellationToken.None);
        }
        catch (Exception inner) { log.LogError(inner, "Fehlerprotokoll nicht beschreibbar"); }
        ctx.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await ctx.Response.WriteAsJsonAsync(new ProblemDetails { Status = 500, Title = "Das hat nicht geklappt. Bitte später erneut versuchen." }, ct);
        return true;
    }

    static string? Cut(string? s, int max) => string.IsNullOrEmpty(s) ? s : s.Length <= max ? s : s[..max];
}
