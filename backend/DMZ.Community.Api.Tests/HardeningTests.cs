using System.Net;
using System.Net.Http.Json;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Endpoints;
using DMZ.Community.Api.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace DMZ.Community.Api.Tests;

/// <summary>Eingabeprüfung, Konflikte und Fehlerbehandlung jenseits des normalen Ablaufs.</summary>
public class HardeningTests
{
    static PostInput Event(string title, DateTimeOffset start, DateTimeOffset? end = null, string? place = null, string? category = null) =>
        new(PostKind.Event, title, "", Visibility.Public, start, end, place, category, null, false);

    [Fact]
    public async Task Unknown_enum_values_are_rejected_instead_of_stored()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var (_, member) = await app.RegisterAsync("m@test.example");

        // Zahlen statt Namen sind erlaubt, aber nur für bekannte Werte.
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/posts",
            new { kind = 99, title = "X", body = "", visibility = "public", notify = false })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/posts",
            new { kind = "news", title = "X", body = "", visibility = 7, notify = false })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync($"/api/admin/members/{member.Id}/status", new { status = 42 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync($"/api/admin/members/{member.Id}/role", new { role = 42 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/polls",
            new { question = "Frage?", visibility = 5, options = new[] { new { text = "A" }, new { text = "B" } } })).StatusCode);
        Assert.Empty(await TestApp.Read<List<PostDto>>(await admin.GetAsync("/api/admin/posts")));
    }

    [Fact]
    public async Task Too_long_place_category_and_description_are_validation_errors_not_server_errors()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var start = DateTimeOffset.UtcNow.AddDays(1);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/posts", Event("Termin", start, place: new string('x', 201)), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/posts", Event("Termin", start, category: new string('x', 61)), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/api/admin/posts", Event("Termin", start, place: new string('x', 200), category: new string('x', 60)), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/campaigns",
            new CampaignInput("Aktion", new string('x', 2001), 1000, null, true, null), TestApp.Json)).StatusCode);
    }

    [Fact]
    public async Task Times_are_stored_as_utc_whatever_offset_the_app_sends()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var berlin = new DateTimeOffset(2027, 1, 15, 19, 0, 0, TimeSpan.FromHours(1));
        var created = await TestApp.Read<PostDto>(await admin.PostAsJsonAsync("/api/admin/posts", Event("Abendtermin", berlin, berlin.AddHours(2)), TestApp.Json));
        Assert.Equal(TimeSpan.Zero, created.StartsAt!.Value.Offset);
        Assert.Equal(berlin, created.StartsAt);

        // Der Kalender findet den Termin über einen Zeitraum in UTC.
        var events = await TestApp.Read<List<PostDto>>(await app.Anonymous().GetAsync("/api/events?from=2027-01-15T17:30:00Z&to=2027-01-15T18:30:00Z"));
        Assert.Equal(created.Id, Assert.Single(events).Id);
    }

    [Fact]
    public async Task The_version_is_a_concurrency_token_so_a_stale_save_cannot_overwrite()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var created = await TestApp.Read<PostDto>(await admin.PostAsJsonAsync("/api/admin/posts",
            new PostInput(PostKind.News, "Alt", "", Visibility.Public, null, null, null, null, null, false), TestApp.Json));

        // Fassung 1 im Speicher halten, während eine andere Anfrage den Beitrag ändert.
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        var stale = await db.Posts.SingleAsync(p => p.Id == created.Id);
        (await admin.PutAsJsonAsync($"/api/admin/posts/{created.Id}",
            new PostInput(PostKind.News, "Neu", "", Visibility.Public, null, null, null, null, 1, false), TestApp.Json)).EnsureSuccessStatusCode();

        stale.Title = "Überschrieben"; stale.Version++;
        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => db.SaveChangesAsync());
        Assert.Equal("Neu", (await TestApp.Read<PostDto>(await app.Anonymous().GetAsync($"/api/posts/{created.Id}"))).Title);
    }

    [Fact]
    public async Task Concurrency_conflicts_become_409_and_are_not_logged_as_server_errors()
    {
        var (handler, ctx, logged) = Handler();
        Assert.True(await handler.TryHandleAsync(ctx, new DbUpdateConcurrencyException("gleichzeitig"), CancellationToken.None));
        Assert.Equal(StatusCodes.Status409Conflict, ctx.Response.StatusCode);
        Assert.False(logged());
    }

    [Fact]
    public async Task Requests_aborted_by_the_app_are_not_logged_as_server_errors()
    {
        var (handler, ctx, logged) = Handler();
        using var cts = new CancellationTokenSource();
        ctx.RequestAborted = cts.Token;
        await cts.CancelAsync();
        Assert.True(await handler.TryHandleAsync(ctx, new OperationCanceledException(), CancellationToken.None));
        Assert.False(logged());
    }

    [Fact]
    public async Task Unhandled_server_errors_answer_generically_and_land_in_the_error_log()
    {
        using var app = new TestApp();
        var res = await app.Anonymous().GetAsync("/api/_test/boom");
        Assert.Equal(HttpStatusCode.InternalServerError, res.StatusCode);
        Assert.DoesNotContain("Testfehler", await res.Content.ReadAsStringAsync());
        var errors = await TestApp.Read<List<ErrorDto>>(await (await app.LoginAdminAsync()).GetAsync("/api/admin/errors"));
        var e = Assert.Single(errors);
        Assert.Equal(("server", "Testfehler", "GET /api/_test/boom"), (e.Source, e.Message, e.Where));
    }

    [Fact]
    public async Task The_error_log_keeps_only_the_newest_500_entries()
    {
        using var app = new TestApp();
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDb>();
            var old = DateTimeOffset.UtcNow.AddDays(-1);
            db.Errors.AddRange(Enumerable.Range(0, 505).Select(i => new ErrorEntry { Message = $"alt {i}", At = old.AddSeconds(i) }));
            await db.SaveChangesAsync();
        }
        Assert.Equal(HttpStatusCode.NoContent, (await app.Anonymous().PostAsJsonAsync("/api/client-errors", new ClientErrorInput("neu", null, "Start"))).StatusCode);

        var errors = await TestApp.Read<List<ErrorDto>>(await (await app.LoginAdminAsync()).GetAsync("/api/admin/errors"));
        Assert.Equal(200, errors.Count);
        Assert.Equal("neu", errors[0].Message);
        using var check = app.Services.CreateScope();
        var all = await check.ServiceProvider.GetRequiredService<AppDb>().Errors.Select(x => x.Message).ToListAsync();
        Assert.Equal(500, all.Count);
        Assert.DoesNotContain("alt 0", all);
        Assert.DoesNotContain("alt 5", all);
        Assert.Contains("alt 6", all);
    }

    [Fact]
    public async Task Login_without_known_account_or_without_password_is_401()
    {
        using var app = new TestApp();
        var c = app.Anonymous();
        var unknown = await c.PostAsJsonAsync("/api/auth/login", new LoginRequest("niemand@test.example", "irgendwas-1234"));
        var noPassword = await c.PostAsJsonAsync("/api/auth/login", new { email = TestApp.AdminEmail });
        Assert.Equal(HttpStatusCode.Unauthorized, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, noPassword.StatusCode);
    }

    [Fact]
    public async Task Health_checks_the_database()
    {
        using var app = new TestApp();
        var res = await app.Anonymous().GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("Healthy", await res.Content.ReadAsStringAsync());
    }

    static (ErrorLogHandler Handler, DefaultHttpContext Ctx, Func<bool> Logged) Handler()
    {
        var scopes = new ThrowingScopes();
        var ctx = new DefaultHttpContext();
        ctx.Response.Body = new MemoryStream();
        return (new ErrorLogHandler(scopes, NullLogger<ErrorLogHandler>.Instance), ctx, () => scopes.Used);
    }

    /// <summary>Merkt sich, ob der Handler ins Fehlerprotokoll schreiben wollte.</summary>
    sealed class ThrowingScopes : IServiceScopeFactory
    {
        public bool Used { get; private set; }
        public IServiceScope CreateScope() { Used = true; throw new InvalidOperationException("Fehlerprotokoll im Test nicht verfügbar"); }
    }
}
