namespace DMZ.Community.Api.Domain;

/// <summary>Wer einen Beitrag oder Termin sehen darf (README, Abschnitt 4).</summary>
public enum Visibility { Public = 0, Members = 1 }

/// <summary>Art eines Beitrags im Feed. Termine erscheinen zusätzlich im Kalender.</summary>
public enum PostKind { News = 0, Event = 1, Family = 2, Condolence = 3 }

/// <summary>Member: Mitglied. Admin: alles. Editor (Redaktion): Beiträge, Termine, Aktionen, Bilder. Treasurer (Kasse): Spenden erfassen.</summary>
public enum UserRole { Member = 0, Admin = 1, Editor = 2, Treasurer = 3 }

/// <summary>Pending: registriert, wartet auf Freischaltung. Active: aktives Mitglied. Blocked: gesperrt.</summary>
public enum MemberStatus { Pending = 0, Active = 1, Blocked = 2 }

public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Email { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public UserRole Role { get; set; }
    public MemberStatus Status { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Post : IRichContent
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public PostKind Kind { get; set; }
    public string Title { get; set; } = "";
    public string Body { get; set; } = "";
    public Visibility Visibility { get; set; }
    public DateTimeOffset PublishedAt { get; set; } = DateTimeOffset.UtcNow;
    /// <summary>Nur bei Terminen. Alle Zeiten UTC, die App zeigt sie in Berliner Zeit.</summary>
    public DateTimeOffset? StartsAt { get; set; }
    public DateTimeOffset? EndsAt { get; set; }
    public string? Place { get; set; }
    /// <summary>Kalender-Kategorie, z. B. Gemeinde, Unterricht, Gemeindereise; bei Familie Hochzeit oder Geburt.</summary>
    public string? Category { get; set; }
    /// <summary>Längerer Text für die Detailseite (einfaches Markdown).</summary>
    public string? Details { get; set; }
    public Guid? ImageId { get; set; }
    public string? LinksJson { get; set; }
    public string? YoutubeId { get; set; }
    /// <summary>Automatisch erneut anzeigen: alle N Tage ab NextRepeatAt (Beitrag rückt auf Start nach oben, Mitteilung geht erneut raus).</summary>
    public int? RepeatEveryDays { get; set; }
    public DateTimeOffset? NextRepeatAt { get; set; }
    /// <summary>Entwurf: nur in der Verwaltung sichtbar, nie im Feed, Kalender oder als Nachricht. Beim Veröffentlichen gilt der Zeitpunkt als PublishedAt.</summary>
    public bool Draft { get; set; }
    /// <summary>Zählt bei jeder Änderung hoch; Grundlage für die Konflikterkennung (409).</summary>
    public int Version { get; set; } = 1;
}

public class Reaction
{
    public Guid PostId { get; set; }
    /// <summary>Wer reagiert hat: "u:{Nutzer-ID}" bei aktiven Mitgliedern, "d:{Geräte-ID}" bei Gästen ohne Anmeldung.</summary>
    public string Actor { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Campaign : IRichContent
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    /// <summary>Geld immer als ganzzahlige Cent.</summary>
    public long GoalCents { get; set; }
    public DateTimeOffset? EndsAt { get; set; }
    public bool Active { get; set; } = true;
    /// <summary>Entwurf: nur in der Verwaltung sichtbar, nie in Spenden, Feed oder als Nachricht. Beim Veröffentlichen gilt der Zeitpunkt als PublishedAt.</summary>
    public bool Draft { get; set; }
    /// <summary>Wann die Aktion zuletzt (erneut) angezeigt wurde; bestimmt die Stelle im Feed.</summary>
    public DateTimeOffset PublishedAt { get; set; } = DateTimeOffset.UtcNow;
    public string? Details { get; set; }
    public Guid? ImageId { get; set; }
    public string? LinksJson { get; set; }
    public string? YoutubeId { get; set; }
    public int? RepeatEveryDays { get; set; }
    public DateTimeOffset? NextRepeatAt { get; set; }
    /// <summary>Von der Redaktion im Formular eingetragener Stand („Bisher gesammelt“, z. B. aus FundraisingBox oder Kontoauszug), in Cent.</summary>
    public long ReportedRaisedCents { get; set; }
    /// <summary>Von der Redaktion eingetragene Anzahl Spenden (optional, sonst 0).</summary>
    public int ReportedDonorCount { get; set; }
    /// <summary>Wann der eingetragene Stand zuletzt geändert wurde.</summary>
    public DateTimeOffset? ReportedAt { get; set; }
    public int Version { get; set; } = 1;
}

/// <summary>Eine einzeln erfasste Spende (Schnittstelle für einen späteren Import). Wird zum eingetragenen Stand der Aktion addiert.</summary>
public class Donation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    /// <summary>Null = allgemeine Spende ohne Aktion.</summary>
    public Guid? CampaignId { get; set; }
    public long AmountCents { get; set; }
    public DateTimeOffset DonatedAt { get; set; } = DateTimeOffset.UtcNow;
    public string? Note { get; set; }
}

public class PushDevice
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Token { get; set; } = "";
    /// <summary>Gesetzt, wenn die App mit angemeldetem Mitglied registriert wurde.</summary>
    public Guid? UserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>Hochgeladenes Bild (Beitragsbild oder Bild im Text), in der Datenbank gespeichert; für größere Mengen später Blob Storage.</summary>
public class StoredImage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string ContentType { get; set; } = "";
    public byte[] Data { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>
/// Anonymer Nutzungszähler (README, Abschnitt 20): wie oft ein Ereignis an einem Tag (Berliner Zeit) vorkam,
/// optional für einen Beitrag oder eine Spendenaktion (Ref, sonst Guid.Empty). Keine Person, kein Gerät, keine Adresse.
/// </summary>
public class UsageCount
{
    public DateOnly Day { get; set; }
    public string Name { get; set; } = "";
    public Guid Ref { get; set; }
    public int Count { get; set; }
}

/// <summary>
/// Freiwillige Unterstützung der App (README, Abschnitt 21). Eine Zeile je laufender oder beendeter Unterstützung:
/// aus der App gemeldet (Kennung zufällig, vom Handy erzeugt, keine Geräte-ID) oder von der Verwaltung eingetragen.
/// Gespeichert werden nur Betrag, Weg und Beginn/Ende; ein Name nur, wenn die Person das in der App wählt
/// (dann `UserId`) oder die Verwaltung eine kurze Bezeichnung einträgt. Keine Zahlungsdaten.
/// </summary>
public class SupportPledge
{
    public Guid Id { get; set; }
    /// <summary>"app" oder "admin".</summary>
    public string Source { get; set; } = "app";
    public int AmountCents { get; set; }
    /// <summary>"webform", "standingOrder" oder "other".</summary>
    public string Via { get; set; } = "webform";
    public DateOnly StartedOn { get; set; }
    public DateOnly? EndedOn { get; set; }
    public Guid? UserId { get; set; }
    public string? Label { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

/// <summary>Fehlerprotokoll für die Verwaltung: Fehler der App und unbehandelte Fehler des Servers.</summary>
public class ErrorEntry
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public DateTimeOffset At { get; set; } = DateTimeOffset.UtcNow;
    /// <summary>"app" oder "server".</summary>
    public string Source { get; set; } = "app";
    public string Message { get; set; } = "";
    public string? Detail { get; set; }
    public string? Where { get; set; }
}

/// <summary>Umfrage der Verwaltung (README, Abschnitt 18), z. B. Terminfindung oder Themenwünsche. Abstimmen dürfen nur aktive Mitglieder.</summary>
public class Poll
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Question { get; set; } = "";
    public string? Description { get; set; }
    public Visibility Visibility { get; set; }
    /// <summary>Mehrere Antworten erlaubt (z. B. alle passenden Termine), sonst genau eine.</summary>
    public bool MultipleChoice { get; set; }
    /// <summary>Teilnehmende sehen das Ergebnis, nachdem sie abgestimmt haben (und alle, sobald die Umfrage beendet ist). Die Verwaltung sieht es immer.</summary>
    public bool ShowResults { get; set; } = true;
    public DateTimeOffset? ClosesAt { get; set; }
    /// <summary>Von Hand beendet.</summary>
    public bool Closed { get; set; }
    /// <summary>Entwurf: nur in der Verwaltung sichtbar, keine Abstimmung und keine Nachricht. Beim Veröffentlichen gilt der Zeitpunkt als PublishedAt.</summary>
    public bool Draft { get; set; }
    public DateTimeOffset PublishedAt { get; set; } = DateTimeOffset.UtcNow;
    public int Version { get; set; } = 1;
    public List<PollOption> Options { get; set; } = [];

    public bool IsClosed(DateTimeOffset now) => Closed || (ClosesAt is { } c && c <= now);
}

public class PollOption
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PollId { get; set; }
    public string Text { get; set; } = "";
    public int Position { get; set; }
}

/// <summary>Eine Stimme: ein Mitglied für eine Antwort. Bei Mehrfachauswahl mehrere Zeilen je Mitglied.</summary>
public class PollVote
{
    public Guid PollId { get; set; }
    public Guid OptionId { get; set; }
    public Guid UserId { get; set; }
    public DateTimeOffset At { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>
/// Gemeinde-Challenge (README, Abschnitt 19): gemeinsames Ziel in einem Zeitraum, z. B. 1000 Seiten Koran oder 10.000 Dhikr in drei Wochen.
/// Aktive Mitglieder tragen ihren Teil selbst ein; sichtbar ist nur der Gesamtstand, nie wer wie viel beigetragen hat.
/// </summary>
public class Challenge
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    /// <summary>Einheit, z. B. „Seiten“ oder „Dhikr“.</summary>
    public string Unit { get; set; } = "";
    public long Goal { get; set; }
    public DateTimeOffset StartsAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset EndsAt { get; set; }
    public Visibility Visibility { get; set; }
    /// <summary>Tippzähler in der App anbieten (z. B. für Dhikr); die Eingabe einer Zahl geht immer.</summary>
    public bool Counter { get; set; }
    /// <summary>Beim Erreichen des Ziels eine Nachricht aufs Handy senden (einmal).</summary>
    public bool NotifyOnGoal { get; set; }
    /// <summary>Wann das Ziel zum ersten Mal erreicht wurde; bleibt gesetzt, auch wenn später etwas zurückgenommen wird.</summary>
    public DateTimeOffset? GoalReachedAt { get; set; }
    public bool Draft { get; set; }
    public DateTimeOffset PublishedAt { get; set; } = DateTimeOffset.UtcNow;
    public int Version { get; set; } = 1;

    public bool IsRunning(DateTimeOffset now) => StartsAt <= now && now < EndsAt;
}

/// <summary>Ein eingetragener Beitrag eines Mitglieds (z. B. 5 Seiten). Mehrere Einträge je Mitglied; nur das Mitglied selbst sieht seine.</summary>
public class ChallengeEntry
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ChallengeId { get; set; }
    public Guid UserId { get; set; }
    public int Amount { get; set; }
    public DateTimeOffset At { get; set; } = DateTimeOffset.UtcNow;
}
