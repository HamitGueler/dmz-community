namespace DMZ.Community.Api.Services;

/// <summary>
/// Nutzungsstatistik (README, Abschnitt 20): feste Liste erlaubter Ereignisse und der Berliner Kalendertag.
/// Die App zählt nur, was hier steht; unbekannte Namen werden abgewiesen, damit niemand beliebige Daten ablegen kann.
/// </summary>
public static class Usage
{
    /// <summary>Ereignisse ohne Bezug.</summary>
    public static readonly IReadOnlySet<string> Plain = new HashSet<string>(StringComparer.Ordinal)
    {
        "appOpen", "pushOpen", "widgetOpen",
        "donateOpen", "donateDone", "ibanCopy",
        "supportView", "supportOpen", "supportDone",
        "quranOpen", "quranPage", "duaView",
        "prayerView", "calendarView", "readView", "donateView",
        "pollVote", "challengeEntry", "reaction",
    };

    /// <summary>Ereignisse, die einen Beitrag oder eine Spendenaktion betreffen dürfen (Ref).</summary>
    public static readonly IReadOnlySet<string> WithRef = new HashSet<string>(StringComparer.Ordinal)
    {
        "postView", "campaignView", "linkOpen", "videoOpen",
    };

    /// <summary>Höchstens so viele verschiedene Einträge je Sendung, und höchstens so viel je Eintrag.</summary>
    public const int MaxItems = 40, MaxCount = 200;

    /// <summary>Wie lange Zähler aufbewahrt werden; ältere Tage werden beim Schreiben entfernt.</summary>
    public const int KeepMonths = 25;

    public static bool Known(string name) => Plain.Contains(name) || WithRef.Contains(name);

    static readonly TimeZoneInfo Berlin = TimeZoneInfo.FindSystemTimeZoneById("Europe/Berlin");

    /// <summary>Heutiger Tag in Berlin; gezählt wird nach dem Tag, an dem der Server die Sendung erhält.</summary>
    public static DateOnly Today(TimeProvider time) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(time.GetUtcNow(), Berlin).DateTime);
}
