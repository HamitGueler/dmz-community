using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using DMZ.Community.Api.Endpoints;
using DMZ.Community.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace DMZ.Community.Api.Tests;

public sealed class FakePush : IPushSender
{
    public List<(string[] Tokens, string Title, PushLink? Link)> Sent { get; } = [];
    public Task SendAsync(IReadOnlyCollection<string> tokens, string title, string body, PushLink? link, CancellationToken ct)
    {
        Sent.Add((tokens.ToArray(), title, link));
        return Task.CompletedTask;
    }
}

/// <summary>Uhr für Tests: ohne gesetzte Zeit die echte Uhr.</summary>
public sealed class FakeTime : TimeProvider
{
    public DateTimeOffset? Now { get; set; }
    public override DateTimeOffset GetUtcNow() => Now ?? base.GetUtcNow();
}

/// <summary>Startet die echte API mit eigener SQLite-Datei je Test und einem Admin-Konto.</summary>
public sealed class TestApp : WebApplicationFactory<Program>
{
    public const string AdminEmail = "admin@test.example", AdminPassword = "Admin-Passwort-1";
    readonly string _db = Path.Combine(Path.GetTempPath(), $"dmz-community-{Guid.NewGuid():N}.db");
    public FakePush Push { get; } = new();
    public FakeTime Time { get; } = new();
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        b.UseEnvironment("Testing");
        b.ConfigureAppConfiguration((_, c) => c.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Sqlite"] = $"Data Source={_db}",
            ["Auth:SigningKey"] = "test-signing-key-test-signing-key-123456",
            ["Auth:BootstrapAdminEmail"] = AdminEmail,
            ["Auth:BootstrapAdminPassword"] = AdminPassword,
            ["Auth:RequestsPerMinute"] = "10000",
        }));
        b.ConfigureServices(s =>
        {
            s.Replace(ServiceDescriptor.Singleton<IPushSender>(Push));
            s.Replace(ServiceDescriptor.Singleton<TimeProvider>(Time));
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        foreach (var f in new[] { _db, _db + "-wal", _db + "-shm" }) try { File.Delete(f); } catch (IOException) { }
    }

    public HttpClient Anonymous() => CreateClient();

    public async Task<(HttpClient Client, ProfileDto Profile)> RegisterAsync(string email, string name = "Test Mitglied")
    {
        var c = CreateClient();
        var res = await c.PostAsJsonAsync("/api/auth/register", new RegisterRequest(email, "Passwort-1234", name));
        res.EnsureSuccessStatusCode();
        var s = (await res.Content.ReadFromJsonAsync<SessionDto>(Json))!;
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", s.Token);
        return (c, s.Profile);
    }

    public async Task<HttpClient> LoginAdminAsync()
    {
        var c = CreateClient();
        var res = await c.PostAsJsonAsync("/api/auth/login", new LoginRequest(AdminEmail, AdminPassword));
        res.EnsureSuccessStatusCode();
        var s = (await res.Content.ReadFromJsonAsync<SessionDto>(Json))!;
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", s.Token);
        return c;
    }

    /// <summary>Registriert ein Mitglied und schaltet es über die Verwaltung frei.</summary>
    public async Task<(HttpClient Client, ProfileDto Profile)> ActiveMemberAsync(string email)
    {
        var (c, p) = await RegisterAsync(email);
        var admin = await LoginAdminAsync();
        (await admin.PostAsJsonAsync($"/api/admin/members/{p.Id}/status", new StatusInput(DMZ.Community.Api.Domain.MemberStatus.Active), Json)).EnsureSuccessStatusCode();
        return (c, p);
    }

    public static async Task<T> Read<T>(HttpResponseMessage r) => (await r.Content.ReadFromJsonAsync<T>(Json))!;
}
