using System.Net.Http.Json;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Services;

public interface IPushSender
{
    Task SendAsync(IReadOnlyCollection<string> tokens, string title, string body, CancellationToken ct);
}

/// <summary>Expo-Push (README, Abschnitt 8): bis zu 100 Nachrichten je Aufruf. Fehler werden protokolliert, nie verschluckt, blockieren aber das Veröffentlichen nicht.</summary>
public sealed class ExpoPushSender(HttpClient http, ILogger<ExpoPushSender> log) : IPushSender
{
    public async Task SendAsync(IReadOnlyCollection<string> tokens, string title, string body, CancellationToken ct)
    {
        foreach (var chunk in tokens.Chunk(100))
        {
            try
            {
                var res = await http.PostAsJsonAsync("https://exp.host/--/api/v2/push/send",
                    chunk.Select(t => new { to = t, title, body, sound = "default" }), ct);
                if (!res.IsSuccessStatusCode) log.LogWarning("Expo-Push antwortete mit {Status}", (int)res.StatusCode);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
            {
                log.LogWarning(ex, "Expo-Push nicht erreichbar");
            }
        }
    }
}

public static class PushAudience
{
    /// <summary>Öffentliche Beiträge gehen an alle Geräte, Mitglieder-Beiträge nur an Geräte aktiver Mitglieder.</summary>
    public static async Task<List<string>> TokensAsync(AppDb db, Visibility visibility, CancellationToken ct)
    {
        var q = db.Devices.AsNoTracking();
        if (visibility == Visibility.Members)
            q = q.Where(d => d.UserId != null && db.Users.Any(u => u.Id == d.UserId && u.Status == MemberStatus.Active));
        return await q.Select(d => d.Token).ToListAsync(ct);
    }
}
