using DMZ.Community.Api.Domain;

namespace DMZ.Community.Api.Endpoints;

public sealed record RegisterRequest(string? Email, string? Password, string? DisplayName);
public sealed record LoginRequest(string? Email, string? Password);
public sealed record ProfileDto(Guid Id, string Email, string DisplayName, UserRole Role, MemberStatus Status);
public sealed record SessionDto(string Token, ProfileDto Profile);

public sealed record PostDto(Guid Id, PostKind Kind, string Title, string Body, Visibility Visibility, DateTimeOffset PublishedAt,
    DateTimeOffset? StartsAt, DateTimeOffset? EndsAt, string? Place, string? Category, int Version, int ReactionCount, bool Reacted, RichDto Rich);

/// <summary>Eingabe der Verwaltung. Version nur beim Ändern (Konflikterkennung), Notify nur beim Anlegen.</summary>
public sealed record PostInput(PostKind Kind, string? Title, string? Body, Visibility Visibility, DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt, string? Place, string? Category, int? Version, bool Notify, RichInput? Rich = null);

public sealed record CampaignDto(Guid Id, string Title, string? Description, long GoalCents, long RaisedCents, int DonorCount,
    DateTimeOffset? EndsAt, bool Active, int Version, DateTimeOffset PublishedAt, RichDto Rich, DateTimeOffset? RaisedUpdatedAt = null);
/// <summary>RaisedCents/DonorCount: eingetragener Stand („Bisher gesammelt“, „Anzahl Spenden“). Beim Anlegen null = 0, beim Ändern null = unverändert.</summary>
public sealed record CampaignInput(string? Title, string? Description, long GoalCents, DateTimeOffset? EndsAt, bool Active, int? Version, RichInput? Rich = null,
    long? RaisedCents = null, int? DonorCount = null);
public sealed record RepublishInput(bool Notify);
public sealed record ClientErrorInput(string? Message, string? Detail, string? Screen);
public sealed record ErrorDto(Guid Id, DateTimeOffset At, string Source, string Message, string? Detail, string? Where);
public sealed record DonationDto(Guid Id, Guid? CampaignId, long AmountCents, DateTimeOffset DonatedAt, string? Note);
public sealed record DonationInput(Guid? CampaignId, long AmountCents, DateTimeOffset? DonatedAt, string? Note);

public sealed record DeviceInput(string? Token);
public sealed record StatusInput(MemberStatus Status);
public sealed record RoleInput(UserRole Role);
public sealed record MemberDto(Guid Id, string Email, string DisplayName, UserRole Role, MemberStatus Status, DateTimeOffset CreatedAt);
public sealed record SummaryDto(int Members, int Pending, int Posts, int Campaigns);
public sealed record InfoDto(string Name, string? Iban, string? AccountHolder, string? Purpose, string? PaypalUrl, string? Address, string? Contact);
