using DMZ.Community.Api.Auth;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace DMZ.Community.Api.Endpoints;

public static class AuthEndpoints
{
    public static ProfileDto ToDto(this User u) => new(u.Id, u.Email, u.DisplayName, u.Role, u.Status);

    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/auth").RequireRateLimiting(AuthSetup.AuthRateLimit);

        // Registrierung: neues Konto wartet auf Freischaltung (Status Pending). Es sieht bis dahin nur Öffentliches.
        g.MapPost("/register", async (RegisterRequest r, AppDb db, IPasswordHasher<User> hasher, [Microsoft.AspNetCore.Mvc.FromServices] SecurityKey key) =>
        {
            var email = AuthSetup.NormalizeEmail(r.Email);
            var name = r.DisplayName?.Trim();
            if (email is null) return Results.ValidationProblem(Err("email", "Bitte eine gültige E-Mail-Adresse eingeben."));
            if (string.IsNullOrEmpty(name) || name.Length > 120) return Results.ValidationProblem(Err("displayName", "Bitte den Namen eingeben (höchstens 120 Zeichen)."));
            if (r.Password is null || r.Password.Length < 8 || r.Password.Length > 128)
                return Results.ValidationProblem(Err("password", "Das Passwort braucht mindestens 8 Zeichen."));
            if (await db.Users.AnyAsync(u => u.Email == email))
                return Results.Conflict(new { title = "Diese E-Mail-Adresse ist schon registriert." });
            var user = new User { Email = email, DisplayName = name, Role = UserRole.Member, Status = MemberStatus.Pending };
            user.PasswordHash = hasher.HashPassword(user, r.Password);
            db.Users.Add(user);
            await db.SaveChangesAsync();
            return Results.Ok(new SessionDto(AuthSetup.IssueToken(key, user), user.ToDto()));
        });

        g.MapPost("/login", async (LoginRequest r, AppDb db, IPasswordHasher<User> hasher, [Microsoft.AspNetCore.Mvc.FromServices] SecurityKey key) =>
        {
            var email = AuthSetup.NormalizeEmail(r.Email);
            var user = email is null ? null : await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            // Gleiche Antwort für unbekannte E-Mail und falsches Passwort.
            if (user is null || r.Password is null || hasher.VerifyHashedPassword(user, user.PasswordHash, r.Password) == PasswordVerificationResult.Failed)
                return Results.Json(new { title = "E-Mail oder Passwort stimmt nicht." }, statusCode: StatusCodes.Status401Unauthorized);
            if (user.Status == MemberStatus.Blocked)
                return Results.Json(new { title = "Dieses Konto ist gesperrt." }, statusCode: StatusCodes.Status403Forbidden);
            return Results.Ok(new SessionDto(AuthSetup.IssueToken(key, user), user.ToDto()));
        });

        app.MapGet("/api/me", async (System.Security.Claims.ClaimsPrincipal p, AppDb db) =>
        {
            var id = p.UserId();
            var user = id is null ? null : await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id);
            return user is null ? Results.Unauthorized() : Results.Ok(user.ToDto());
        }).RequireAuthorization();
    }

    internal static Dictionary<string, string[]> Err(string field, string message) => new() { [field] = [message] };
}
