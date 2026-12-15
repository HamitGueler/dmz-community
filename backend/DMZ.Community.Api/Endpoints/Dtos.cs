using DMZ.Community.Api.Domain;

namespace DMZ.Community.Api.Endpoints;

public sealed record RegisterRequest(string? Email, string? Password, string? DisplayName);
public sealed record LoginRequest(string? Email, string? Password);
public sealed record ProfileDto(Guid Id, string Email, string DisplayName, UserRole Role, MemberStatus Status);
public sealed record SessionDto(string Token, ProfileDto Profile);

public sealed record PostDto(Guid Id, PostKind Kind, string Title, string Body, Visibility Visibility, DateTimeOffset PublishedAt,
    DateTimeOffset? StartsAt, DateTimeOffset? EndsAt, string? Place, string? Category, int Version, int ReactionCount, bool Reacted);

/// <summary>Eingabe der Verwaltung. Version nur beim Ändern (Konflikterkennung), Notify nur beim Anlegen.</summary>
public sealed record PostInput(PostKind Kind, string? Title, string? Body, Visibility Visibility, DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt, string? Place, string? Category, int? Version, bool Notify);

public sealed record CampaignDto(Guid Id, string Title, string? Description, long GoalCents, long RaisedCents, int DonorCount,
    DateTimeOffset? EndsAt, bool Active, int Version);
public sealed record CampaignInput(string? Title, string? Description, long GoalCents, DateTimeOffset? EndsAt, bool Active, int? Version);
public sealed record DonationDto(Guid Id, Guid? CampaignId, long AmountCents, DateTimeOffset DonatedAt, string? Note);
public sealed record DonationInput(Guid? CampaignId, long AmountCents, DateTimeOffset? DonatedAt, string? Note);

public sealed record DeviceInput(string? Token);
public sealed record StatusInput(MemberStatus Status);
public sealed record RoleInput(UserRole Role);
public sealed record MemberDto(Guid Id, string Email, string DisplayName, UserRole Role, MemberStatus Status, DateTimeOffset CreatedAt);
public sealed record SummaryDto(int Members, int Pending, int Posts, int Campaigns);
public sealed record InfoDto(string Name, string? Iban, string? AccountHolder, string? Purpose, string? PaypalUrl, string? Address, string? Contact);
