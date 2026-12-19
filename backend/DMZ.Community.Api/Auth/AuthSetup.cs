using System.IdentityModel.Tokens.Jwt;
using System.Net.Mail;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace DMZ.Community.Api.Auth;

/// <summary>
/// Anmeldung (README, Abschnitt 5): einfache eigene Konten mit E-Mail und Passwort, austauschbar
/// gegen den zentralen Login (Entra External ID). Das Token trägt nur die Nutzer-ID; Rolle und
/// Status werden bei jeder Anfrage aus der Datenbank gelesen, damit Freischaltung, Sperre und
/// Rollenwechsel sofort wirken.
/// </summary>
public static class AuthSetup
{
    public const string AdminPolicy = "Admin", ContentPolicy = "Content", CashPolicy = "Cash", StaffPolicy = "Staff", ActiveMemberPolicy = "ActiveMember", AuthRateLimit = "auth", ReactionRateLimit = "reaction", ErrorRateLimit = "errors", UsageRateLimit = "usage", SupportRateLimit = "support";
    public const string Issuer = "dmz-community", Audience = "dmz-community-app";
    public static readonly TimeSpan TokenLifetime = TimeSpan.FromDays(30);

    public sealed class Options
    {
        /// <summary>Mindestens 32 Zeichen. Leer ist nur in Development erlaubt (dann zufällig je Start).</summary>
        public string? SigningKey { get; set; }
        public string? BootstrapAdminEmail { get; set; }
        public string? BootstrapAdminPassword { get; set; }
        public int RequestsPerMinute { get; set; } = 10;
    }

    public static void AddCommunityAuth(this WebApplicationBuilder builder)
    {
        var opts = builder.Configuration.GetSection("Auth").Get<Options>() ?? new Options();
        builder.Services.Configure<Options>(builder.Configuration.GetSection("Auth"));

        var key = opts.SigningKey;
        if (string.IsNullOrWhiteSpace(key))
        {
            if (!builder.Environment.IsDevelopment() && !builder.Environment.IsEnvironment("Testing"))
                throw new InvalidOperationException("Auth:SigningKey fehlt (mindestens 32 Zeichen).");
            key = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(48));
        }
        if (key.Length < 32) throw new InvalidOperationException("Auth:SigningKey muss mindestens 32 Zeichen haben.");
        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        builder.Services.AddSingleton<SecurityKey>(signingKey);

        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
        {
            o.MapInboundClaims = false;
            o.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = Issuer, ValidAudience = Audience, IssuerSigningKey = signingKey,
                ValidateIssuer = true, ValidateAudience = true, ValidateLifetime = true, ValidateIssuerSigningKey = true,
                ClockSkew = TimeSpan.FromMinutes(1),
            };
        });
        builder.Services.AddAuthorizationBuilder()
            .AddPolicy(ActiveMemberPolicy, p => p.RequireAuthenticatedUser().AddRequirements(new DbUserRequirement(null)))
            .AddPolicy(AdminPolicy, p => p.RequireAuthenticatedUser().AddRequirements(new DbUserRequirement([UserRole.Admin])))
            .AddPolicy(ContentPolicy, p => p.RequireAuthenticatedUser().AddRequirements(new DbUserRequirement([UserRole.Admin, UserRole.Editor])))
            .AddPolicy(CashPolicy, p => p.RequireAuthenticatedUser().AddRequirements(new DbUserRequirement([UserRole.Admin, UserRole.Treasurer])))
            .AddPolicy(StaffPolicy, p => p.RequireAuthenticatedUser().AddRequirements(new DbUserRequirement([UserRole.Admin, UserRole.Editor, UserRole.Treasurer])));
        builder.Services.AddScoped<IAuthorizationHandler, DbUserHandler>();
        builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();

        builder.Services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.AddPolicy(ReactionRateLimit, ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 60, Window = TimeSpan.FromMinutes(1) }));
            o.AddPolicy(ErrorRateLimit, ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
            // Nutzungszähler: die App sendet höchstens etwa einmal pro Minute gesammelt; die Adresse dient nur der Begrenzung und wird nicht gespeichert.
            o.AddPolicy(UsageRateLimit, ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
            // Meldungen zur App-Unterstützung: wenige je Person; die Adresse dient nur der Begrenzung.
            o.AddPolicy(SupportRateLimit, ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
            o.AddPolicy(AuthRateLimit, ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = Math.Max(1, opts.RequestsPerMinute), Window = TimeSpan.FromMinutes(1) }));
        });
    }

    public static string IssueToken(SecurityKey key, User user)
    {
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(Issuer, Audience,
            [new Claim("sub", user.Id.ToString()), new Claim("name", user.DisplayName)],
            expires: DateTime.UtcNow.Add(TokenLifetime), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public static Guid? UserId(this ClaimsPrincipal p) =>
        Guid.TryParse(p.FindFirstValue("sub"), out var id) ? id : null;

    public static string? NormalizeEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email) || email.Length > 256) return null;
        try { var a = new MailAddress(email.Trim()); return a.Address == email.Trim() ? a.Address.ToLowerInvariant() : null; }
        catch (FormatException) { return null; }
    }

    /// <summary>Legt beim ersten Start das Admin-Konto an, falls es noch keinen Admin gibt.</summary>
    public static async Task EnsureBootstrapAdminAsync(this WebApplication app)
    {
        var o = app.Services.GetRequiredService<Microsoft.Extensions.Options.IOptions<Options>>().Value;
        if (string.IsNullOrWhiteSpace(o.BootstrapAdminEmail) || string.IsNullOrWhiteSpace(o.BootstrapAdminPassword)) return;
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        if (await db.Users.AnyAsync(u => u.Role == UserRole.Admin)) return;
        var email = NormalizeEmail(o.BootstrapAdminEmail) ?? throw new InvalidOperationException("Auth:BootstrapAdminEmail ist keine gültige E-Mail.");
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
        var admin = new User { Email = email, DisplayName = "Verwaltung", Role = UserRole.Admin, Status = MemberStatus.Active };
        admin.PasswordHash = hasher.HashPassword(admin, o.BootstrapAdminPassword);
        db.Users.Add(admin);
        await db.SaveChangesAsync();
    }
}

/// <summary>Roles = erlaubte Rollen; null = jedes aktive Mitglied.</summary>
public sealed record DbUserRequirement(UserRole[]? Roles) : IAuthorizationRequirement;

public sealed class DbUserHandler(AppDb db) : AuthorizationHandler<DbUserRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext ctx, DbUserRequirement req)
    {
        var id = ctx.User.UserId();
        if (id is null) return;
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id);
        if (user is { Status: MemberStatus.Active } && (req.Roles is null || req.Roles.Contains(user.Role))) ctx.Succeed(req);
    }
}
