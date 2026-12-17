using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Services;

/// <summary>
/// „Erneut anzeigen“ und automatische Wiederholung: Der Eintrag bekommt ein neues Veröffentlichungsdatum (rückt auf Start nach oben),
/// die Mitteilung geht erneut an die Geräte, die ihn sehen dürfen. Ein eingestellter Rhythmus (alle N Tage) läuft ohne weiteres Zutun.
/// </summary>
public static class Repeat
{
    public static async Task RepublishAsync(AppDb db, IPushSender push, Post post, bool notify, DateTimeOffset now, CancellationToken ct)
    {
        post.PublishedAt = now; post.Version++;
        Advance(post, now);
        await db.SaveChangesAsync(ct);
        if (notify) await SendAsync(db, push, post.Visibility, post.Title, post.Body, PushLink.For(post), ct);
    }

    public static async Task RepublishAsync(AppDb db, IPushSender push, Campaign c, bool notify, DateTimeOffset now, CancellationToken ct)
    {
        c.PublishedAt = now; c.Version++;
        Advance(c, now);
        await db.SaveChangesAsync(ct);
        if (notify) await SendAsync(db, push, Visibility.Public, c.Title, c.Description ?? "Jetzt spenden", null, ct);
    }

    /// <summary>Nächster Termin des Rhythmus: immer in der Zukunft, auch wenn der Dienst länger nicht lief.</summary>
    static void Advance(IRichContent c, DateTimeOffset now)
    {
        if (c.RepeatEveryDays is not { } days || c.NextRepeatAt is not { } next) return;
        while (next <= now) next = next.AddDays(days);
        c.NextRepeatAt = next;
    }

    static async Task SendAsync(AppDb db, IPushSender push, Visibility v, string title, string body, PushLink? link, CancellationToken ct)
    {
        var tokens = await PushAudience.TokensAsync(db, v, ct);
        if (tokens.Count > 0) await push.SendAsync(tokens, title, body.Length <= 120 ? body : body[..117] + "…", link, ct);
    }

    /// <summary>Ein Durchlauf: alles, was fällig ist, wird erneut angezeigt. Gibt die Zahl der erneuerten Einträge zurück.</summary>
    public static async Task<int> RunOnceAsync(AppDb db, IPushSender push, DateTimeOffset now, CancellationToken ct)
    {
        var n = 0;
        // Zeitvergleiche im Speicher: SQLite kann DateTimeOffset nicht sortieren oder vergleichen.
        var posts = (await db.Posts.Where(p => p.RepeatEveryDays != null && !p.Draft).ToListAsync(ct))
            .Where(p => p.NextRepeatAt <= now && (p.Kind != PostKind.Event || p.StartsAt > now)).ToList();
        foreach (var p in posts) { await RepublishAsync(db, push, p, true, now, ct); n++; }
        var camps = (await db.Campaigns.Where(c => c.RepeatEveryDays != null && c.Active).ToListAsync(ct))
            .Where(c => c.NextRepeatAt <= now && (c.EndsAt is null || c.EndsAt > now)).ToList();
        foreach (var c in camps) { await RepublishAsync(db, push, c, true, now, ct); n++; }
        return n;
    }
}

/// <summary>Prüft regelmäßig, ob etwas erneut angezeigt werden muss. Ausschalten mit Repeat:Enabled=false (Tests).</summary>
public sealed class RepeatService(IServiceScopeFactory scopes, IConfiguration config, ILogger<RepeatService> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        if (!config.GetValue("Repeat:Enabled", true)) return;
        var every = TimeSpan.FromSeconds(Math.Max(30, config.GetValue("Repeat:Seconds", 300)));
        using var timer = new PeriodicTimer(every);
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                var n = await Repeat.RunOnceAsync(scope.ServiceProvider.GetRequiredService<AppDb>(), scope.ServiceProvider.GetRequiredService<IPushSender>(), DateTimeOffset.UtcNow, ct);
                if (n > 0) log.LogInformation("{Count} Einträge erneut angezeigt", n);
            }
            catch (Exception ex) when (ex is not OperationCanceledException) { log.LogError(ex, "Automatisches Erneut-Anzeigen ist fehlgeschlagen"); }
        } while (await timer.WaitForNextTickAsync(ct));
    }
}
