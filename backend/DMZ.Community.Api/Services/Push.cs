using System.Net.Http.Json;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Services;

public interface IPushSender
{
    Task SendAsync(IReadOnlyCollection<string> tokens, string title, string body, PushLink? link, CancellationToken ct);
}

/// <summary>
/// Bezug einer Nachricht für die App (README, Abschnitt 8 und 15): welcher Beitrag, und bei Familiennachrichten
/// die Kategorie „family“, für die die App die Schnellaktion „Mabruk senden“ anmeldet.
/// </summary>
public sealed record PushLink(Guid PostId, string Kind, string? CategoryId)
{
    public const string FamilyCategory = "family";

    public static PushLink For(Post post)
    {
        var kind = post.Kind.ToString().ToLowerInvariant();
        return new PushLink(post.Id, kind, post.Kind == PostKind.Family ? FamilyCategory : null);
    }
}

/// <summary>Expo-Push (README, Abschnitt 8): bis zu 100 Nachrichten je Aufruf. Fehler werden protokolliert, nie verschluckt, blockieren aber das Veröffentlichen nicht.</summary>
public sealed class ExpoPushSender(HttpClient http, ILogger<ExpoPushSender> log) : IPushSender
{
    public async Task SendAsync(IReadOnlyCollection<string> tokens, string title, string body, PushLink? link, CancellationToken ct)
    {
        foreach (var chunk in tokens.Chunk(100))
        {
            try
            {
                var res = await http.PostAsJsonAsync("https://exp.host/--/api/v2/push/send",
                    chunk.Select(t => PushPayload.Message(t, title, body, link)), ct);
                if (!res.IsSuccessStatusCode) log.LogWarning("Expo-Push antwortete mit {Status}", (int)res.StatusCode);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
            {
                log.LogWarning(ex, "Expo-Push nicht erreichbar");
            }
        }
    }
}

public static class PushPayload
{
    /// <summary>Eine Expo-Nachricht; Felder ohne Wert werden weggelassen.</summary>
    public static Dictionary<string, object> Message(string token, string title, string body, PushLink? link)
    {
        var m = new Dictionary<string, object> { ["to"] = token, ["title"] = title, ["body"] = body, ["sound"] = "default" };
        if (link is null) return m;
        m["data"] = new Dictionary<string, string> { ["postId"] = link.PostId.ToString(), ["kind"] = link.Kind };
        if (link.CategoryId is not null) m["categoryId"] = link.CategoryId;
        return m;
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
