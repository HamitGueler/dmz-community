using DMZ.Community.Api.Domain;

namespace DMZ.Community.Api.Endpoints;

public sealed record RegisterRequest(string? Email, string? Password, string? DisplayName);
public sealed record LoginRequest(string? Email, string? Password);
public sealed record ProfileDto(Guid Id, string Email, string DisplayName, UserRole Role, MemberStatus Status);
public sealed record SessionDto(string Token, ProfileDto Profile);

public sealed record PostDto(Guid Id, PostKind Kind, string Title, string Body, Visibility Visibility, DateTimeOffset PublishedAt,
    DateTimeOffset? StartsAt, DateTimeOffset? EndsAt, string? Place, string? Category, int Version, int ReactionCount, bool Reacted, RichDto Rich, bool Draft = false);

/// <summary>Eingabe der Verwaltung. Version nur beim Ändern (Konflikterkennung). Notify beim Anlegen und beim Veröffentlichen eines Entwurfs. Draft: als Entwurf speichern.</summary>
public sealed record PostInput(PostKind Kind, string? Title, string? Body, Visibility Visibility, DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt, string? Place, string? Category, int? Version, bool Notify, RichInput? Rich = null, bool Draft = false);

public sealed record CampaignDto(Guid Id, string Title, string? Description, long GoalCents, long RaisedCents, int DonorCount,
    DateTimeOffset? EndsAt, bool Active, int Version, DateTimeOffset PublishedAt, RichDto Rich, DateTimeOffset? RaisedUpdatedAt = null, bool Draft = false);
/// <summary>
/// RaisedCents/DonorCount: eingetragener Stand („Bisher gesammelt“, „Anzahl Spenden“). Beim Anlegen null = 0, beim Ändern null = unverändert.
/// Draft: als Entwurf speichern; ein Entwurf wird mit Draft=false veröffentlicht, zurück zum Entwurf geht nicht.
/// </summary>
public sealed record CampaignInput(string? Title, string? Description, long GoalCents, DateTimeOffset? EndsAt, bool Active, int? Version, RichInput? Rich = null,
    long? RaisedCents = null, int? DonorCount = null, bool Draft = false);
public sealed record RepublishInput(bool Notify);
public sealed record ClientErrorInput(string? Message, string? Detail, string? Screen);
public sealed record ErrorDto(Guid Id, DateTimeOffset At, string Source, string Message, string? Detail, string? Where);
/// <summary>Gesammelte Zähler der App (README, Abschnitt 20). Ref nur bei Ereignissen zu einem Beitrag oder einer Aktion.</summary>
public sealed record UsageInput(List<UsageItem>? Events);
public sealed record UsageItem(string? Name, Guid? Ref, int Count = 1);
/// <summary>Monat als „yyyy-MM“; Counts je Ereignis (nur Ereignisse mit mindestens 1).</summary>
public sealed record UsageMonthDto(string Month, Dictionary<string, int> Counts);
public sealed record UsageTopDto(Guid Id, string Kind, string Title, int Views, int Opens);
public sealed record SupportPledgeInput(int AmountCents, string? Via, bool Share = false);
public sealed record SupporterInput(int AmountCents, string? Via, DateOnly StartedOn, DateOnly? EndedOn, string? Label);
public sealed record SupportMonthDto(string Month, int Active, int Started, int Ended, int MonthlyCents);
public sealed record SupporterDto(Guid? Id, string Source, string Name, int AmountCents, string Via, DateOnly StartedOn, DateOnly? EndedOn);
public sealed record SupportReportDto(int Active, int MonthlyCents, int AverageCents, int FromApp, int FromAdmin, int Anonymous,
    Dictionary<string, int> ByVia, List<SupportMonthDto> Months, List<SupporterDto> Supporters);
public sealed record UsageReportDto(DateOnly From, DateOnly To, List<UsageMonthDto> Months, List<UsageTopDto> Top);
public sealed record DonationDto(Guid Id, Guid? CampaignId, long AmountCents, DateTimeOffset DonatedAt, string? Note);
public sealed record DonationInput(Guid? CampaignId, long AmountCents, DateTimeOffset? DonatedAt, string? Note);

public sealed record DeviceInput(string? Token);
public sealed record StatusInput(MemberStatus Status);
public sealed record RoleInput(UserRole Role);
public sealed record MemberDto(Guid Id, string Email, string DisplayName, UserRole Role, MemberStatus Status, DateTimeOffset CreatedAt);
public sealed record SummaryDto(int Members, int Pending, int Posts, int Campaigns);
public sealed record InfoDto(string Name, string? Iban, string? AccountHolder, string? Purpose, string? PaypalUrl, string? Address, string? Contact);

/// <summary>Umfrage für die App. Votes/Voters nur, wenn der Betrachter das Ergebnis sehen darf (sonst null). MyVotes: eigene Antworten.</summary>
public sealed record PollDto(Guid Id, string Question, string? Description, Visibility Visibility, bool MultipleChoice, bool ShowResults,
    DateTimeOffset? ClosesAt, bool Closed, DateTimeOffset PublishedAt, int Version, List<PollOptionDto> Options, int? Voters, List<Guid> MyVotes, bool CanVote,
    bool Draft = false);
public sealed record PollOptionDto(Guid Id, string Text, int? Votes);
/// <summary>
/// Antworten: Id gesetzt = bestehende Antwort (Stimmen bleiben), ohne Id = neue Antwort; fehlende Antworten werden samt Stimmen gelöscht.
/// Notify: Nachricht beim Veröffentlichen. Draft: als Entwurf speichern; zurück zum Entwurf geht nicht.
/// </summary>
public sealed record PollInput(string? Question, string? Description, Visibility Visibility, bool MultipleChoice, bool ShowResults, DateTimeOffset? ClosesAt,
    bool Closed, List<PollOptionInput>? Options, int? Version, bool Notify = false, bool Draft = false);
public sealed record PollOptionInput(Guid? Id, string? Text);
public sealed record VoteInput(List<Guid>? OptionIds);

/// <summary>
/// Gemeinde-Challenge für die App (README, Abschnitt 19). Total und Participants sind für alle gleich (keine Namen);
/// Mine und MyLast nur für das angemeldete Mitglied selbst. State: upcoming, running oder ended.
/// </summary>
public sealed record ChallengeDto(Guid Id, string Title, string? Description, string Unit, long Goal, long Total, int Participants,
    DateTimeOffset StartsAt, DateTimeOffset EndsAt, Visibility Visibility, bool Counter, bool NotifyOnGoal, DateTimeOffset? GoalReachedAt,
    bool Draft, DateTimeOffset PublishedAt, int Version, string State, long Mine, ChallengeEntryDto? MyLast, bool CanContribute);
public sealed record ChallengeEntryDto(Guid Id, int Amount, DateTimeOffset At);
/// <summary>StartsAt leer = jetzt. Notify: Nachricht beim Veröffentlichen (anlegen ohne Entwurf oder Entwurf veröffentlichen).</summary>
public sealed record ChallengeInput(string? Title, string? Description, string? Unit, long Goal, DateTimeOffset? StartsAt, DateTimeOffset EndsAt,
    Visibility Visibility, bool Counter, bool NotifyOnGoal, int? Version, bool Notify = false, bool Draft = false);
public sealed record EntryInput(int Amount);
