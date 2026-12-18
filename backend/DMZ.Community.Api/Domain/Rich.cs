using System.Text.Json;
using System.Text.RegularExpressions;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Endpoints;
using Microsoft.EntityFrameworkCore;

namespace DMZ.Community.Api.Domain;

/// <summary>Gemeinsame Felder von Beiträgen und Spendenaktionen: Detailtext, Bild, Links, YouTube, automatische Wiederholung.</summary>
public interface IRichContent
{
    string? Details { get; set; }
    Guid? ImageId { get; set; }
    string? LinksJson { get; set; }
    string? YoutubeId { get; set; }
    int? RepeatEveryDays { get; set; }
    DateTimeOffset? NextRepeatAt { get; set; }
}

public sealed record LinkDto(string? Title, string? Url);
public sealed record RichInput(string? Details, Guid? ImageId, List<LinkDto>? Links, string? Youtube, int? RepeatEveryDays, DateTimeOffset? NextRepeatAt);
public sealed record RichDto(string? Details, Guid? ImageId, List<LinkDto> Links, string? YoutubeId, int? RepeatEveryDays, DateTimeOffset? NextRepeatAt);

public static partial class Rich
{
    public const int MaxDetails = 8000, MaxLinks = 8;
    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static RichDto ToRich(this IRichContent c) =>
        new(c.Details, c.ImageId, string.IsNullOrEmpty(c.LinksJson) ? [] : JsonSerializer.Deserialize<List<LinkDto>>(c.LinksJson, Json) ?? [], c.YoutubeId, c.RepeatEveryDays, c.NextRepeatAt);

    [GeneratedRegex(@"^(?:https?://)?(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$", RegexOptions.IgnoreCase)]
    private static partial Regex YoutubeUrl();
    [GeneratedRegex("^[A-Za-z0-9_-]{11}$")]
    private static partial Regex YoutubeBare();

    /// <summary>Akzeptiert einen YouTube-Link oder die 11-stellige Video-ID; gibt die ID zurück, sonst null.</summary>
    public static string? ParseYoutube(string? input)
    {
        var s = input?.Trim();
        if (string.IsNullOrEmpty(s)) return null;
        if (YoutubeBare().IsMatch(s)) return s;
        var m = YoutubeUrl().Match(s);
        return m.Success ? m.Groups[1].Value : null;
    }

    /// <summary>Prüft die Eingabe und übernimmt sie; gibt Fehler im Problem-Format zurück, sonst null.</summary>
    public static async Task<Dictionary<string, string[]>?> ApplyAsync(IRichContent c, RichInput? r, AppDb db)
    {
        r ??= new RichInput(null, null, null, null, null, null);
        var details = string.IsNullOrWhiteSpace(r.Details) ? null : r.Details.Trim();
        if (details is { Length: > MaxDetails }) return AuthEndpoints.Err("details", $"Der Detailtext ist zu lang (höchstens {MaxDetails} Zeichen).");
        var links = new List<LinkDto>();
        foreach (var l in r.Links ?? [])
        {
            var title = l.Title?.Trim(); var url = l.Url?.Trim();
            if (string.IsNullOrEmpty(url) && string.IsNullOrEmpty(title)) continue;
            if (string.IsNullOrEmpty(title) || title.Length > 80) return AuthEndpoints.Err("links", "Jeder Link braucht einen Namen (höchstens 80 Zeichen).");
            if (string.IsNullOrEmpty(url) || url.Length > 500 || !Uri.TryCreate(url, UriKind.Absolute, out var u) || u.Scheme is not ("http" or "https"))
                return AuthEndpoints.Err("links", $"„{title}“: Bitte eine Webadresse mit https:// angeben.");
            links.Add(new LinkDto(title, url));
        }
        if (links.Count > MaxLinks) return AuthEndpoints.Err("links", $"Höchstens {MaxLinks} Links.");
        string? yt = null;
        if (!string.IsNullOrWhiteSpace(r.Youtube) && (yt = ParseYoutube(r.Youtube)) is null)
            return AuthEndpoints.Err("youtube", "Das ist kein YouTube-Link. Bitte den Link des Videos einfügen.");
        if (r.ImageId is { } img && !await db.Images.AnyAsync(i => i.Id == img)) return AuthEndpoints.Err("imageId", "Dieses Bild gibt es nicht. Bitte erneut hochladen.");
        if (r.RepeatEveryDays is { } d)
        {
            if (d is < 1 or > 90) return AuthEndpoints.Err("repeatEveryDays", "Die Wiederholung muss zwischen 1 und 90 Tagen liegen.");
            if (r.NextRepeatAt is null) return AuthEndpoints.Err("nextRepeatAt", "Bitte angeben, wann es das nächste Mal erneut angezeigt wird.");
        }
        c.Details = details; c.ImageId = r.ImageId; c.YoutubeId = yt;
        c.LinksJson = links.Count == 0 ? null : JsonSerializer.Serialize(links, Json);
        c.RepeatEveryDays = r.RepeatEveryDays; c.NextRepeatAt = r.RepeatEveryDays is null ? null : r.NextRepeatAt?.ToUniversalTime();
        return null;
    }
}
