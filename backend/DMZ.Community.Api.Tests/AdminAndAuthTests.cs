using System.Net;
using System.Net.Http.Json;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Endpoints;

namespace DMZ.Community.Api.Tests;

public class AdminAndAuthTests
{
    static PostInput News(string title = "Titel", int? version = null, bool notify = false, Visibility v = Visibility.Public) =>
        new(PostKind.News, title, "Text", v, null, null, null, null, version, notify);

    [Fact]
    public async Task Admin_area_is_closed_to_anonymous_pending_and_members()
    {
        using var app = new TestApp();
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.Anonymous().GetAsync("/api/admin/summary")).StatusCode);
        var (pending, _) = await app.RegisterAsync("p@test.example");
        Assert.Equal(HttpStatusCode.Forbidden, (await pending.GetAsync("/api/admin/summary")).StatusCode);
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(HttpStatusCode.Forbidden, (await member.GetAsync("/api/admin/summary")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await member.PostAsJsonAsync("/api/admin/posts", News(), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await member.PostAsJsonAsync("/api/admin/campaigns", new CampaignInput("X", null, 1, null, true, null))).StatusCode);
    }

    [Fact]
    public async Task Register_validates_and_rejects_duplicates()
    {
        using var app = new TestApp();
        var c = app.Anonymous();
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/auth/register", new RegisterRequest("kein-email", "Passwort-1234", "A"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/auth/register", new RegisterRequest("a@test.example", "kurz", "A"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/auth/register", new RegisterRequest("a@test.example", "Passwort-1234", " "))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.PostAsJsonAsync("/api/auth/register", new RegisterRequest("A@Test.example", "Passwort-1234", "A"))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await c.PostAsJsonAsync("/api/auth/register", new RegisterRequest("a@test.example", "Passwort-1234", "B"))).StatusCode);
    }

    [Fact]
    public async Task Register_cannot_choose_role_or_status()
    {
        using var app = new TestApp();
        var res = await app.Anonymous().PostAsJsonAsync("/api/auth/register", new { email = "x@test.example", password = "Passwort-1234", displayName = "X", role = "Admin", status = "Active" });
        var s = await TestApp.Read<SessionDto>(res);
        Assert.Equal(UserRole.Member, s.Profile.Role);
        Assert.Equal(MemberStatus.Pending, s.Profile.Status);
    }

    [Fact]
    public async Task Login_gives_the_same_answer_for_unknown_email_and_wrong_password_and_refuses_blocked()
    {
        using var app = new TestApp();
        var (_, profile) = await app.RegisterAsync("a@test.example");
        var c = app.Anonymous();
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PostAsJsonAsync("/api/auth/login", new LoginRequest("a@test.example", "falsch-falsch"))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PostAsJsonAsync("/api/auth/login", new LoginRequest("unbekannt@test.example", "Passwort-1234"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.PostAsJsonAsync("/api/auth/login", new LoginRequest("A@test.example", "Passwort-1234"))).StatusCode);
        var admin = await app.LoginAdminAsync();
        await admin.PostAsJsonAsync($"/api/admin/members/{profile.Id}/status", new StatusInput(MemberStatus.Blocked), TestApp.Json);
        Assert.Equal(HttpStatusCode.Forbidden, (await c.PostAsJsonAsync("/api/auth/login", new LoginRequest("a@test.example", "Passwort-1234"))).StatusCode);
    }

    [Fact]
    public async Task Me_returns_the_profile_and_requires_a_token()
    {
        using var app = new TestApp();
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.Anonymous().GetAsync("/api/me")).StatusCode);
        var (c, p) = await app.RegisterAsync("a@test.example", "Aylin");
        var me = await TestApp.Read<ProfileDto>(await c.GetAsync("/api/me"));
        Assert.Equal(p.Id, me.Id);
        Assert.Equal("Aylin", me.DisplayName);
    }

    [Fact]
    public async Task Post_crud_validates_input_and_detects_conflicts()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/posts", News(" "), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/posts",
            new PostInput(PostKind.Event, "Termin", "", Visibility.Public, null, null, null, null, null, false), TestApp.Json)).StatusCode);

        var created = await TestApp.Read<PostDto>(await admin.PostAsJsonAsync("/api/admin/posts", News("Alt"), TestApp.Json));
        Assert.Equal(1, created.Version);
        var updated = await TestApp.Read<PostDto>(await admin.PutAsJsonAsync($"/api/admin/posts/{created.Id}", News("Neu", 1), TestApp.Json));
        Assert.Equal(("Neu", 2), (updated.Title, updated.Version));
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/posts/{created.Id}", News("Veraltet", 1), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync($"/api/admin/posts/{Guid.NewGuid()}", News("X", 1), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/admin/posts/{created.Id}")).StatusCode);
        Assert.Empty(await TestApp.Read<List<PostDto>>(await app.Anonymous().GetAsync("/api/posts")));
    }

    [Fact]
    public async Task Campaign_crud_uses_cents_and_validates()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/campaigns", new CampaignInput("Küche", null, 0, null, true, null))).StatusCode);
        var c = await TestApp.Read<CampaignDto>(await admin.PostAsJsonAsync("/api/admin/campaigns", new CampaignInput("Küche", "Text", 2_000_000, null, true, null)));
        Assert.Equal(0, c.RaisedCents);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/campaigns/{c.Id}", new CampaignInput("Küche", "Text", 2_000_000, null, true, 99))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/admin/campaigns/{c.Id}", new CampaignInput("Küche", "Text", 2_000_000, null, false, 1))).StatusCode);
        Assert.Empty(await TestApp.Read<List<CampaignDto>>(await app.Anonymous().GetAsync("/api/campaigns")));
    }

    [Fact]
    public async Task Campaign_total_is_maintained_on_the_campaign_and_kept_when_omitted()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var c = await TestApp.Read<CampaignDto>(await admin.PostAsJsonAsync("/api/admin/campaigns", new CampaignInput("Küche", null, 2_000_000, null, true, null)));
        Assert.Equal(0, c.RaisedCents);
        Assert.Null(c.RaisedUpdatedAt);

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/api/admin/campaigns/{c.Id}", new CampaignInput("Küche", null, 2_000_000, null, true, 1, RaisedCents: -1))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/api/admin/campaigns/{c.Id}", new CampaignInput("Küche", null, 2_000_000, null, true, 1, DonorCount: -1))).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/admin/campaigns/{c.Id}", new CampaignInput("Küche", null, 2_000_000, null, true, 1, RaisedCents: 1_245_000, DonorCount: 37))).StatusCode);
        var pub = (await TestApp.Read<List<CampaignDto>>(await app.Anonymous().GetAsync("/api/campaigns"))).Single();
        Assert.Equal(1_245_000, pub.RaisedCents);
        Assert.Equal(37, pub.DonorCount);
        Assert.NotNull(pub.RaisedUpdatedAt);

        // Ändern ohne Stand lässt ihn und sein Datum unverändert.
        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/admin/campaigns/{c.Id}", new CampaignInput("Neue Küche", null, 2_000_000, null, true, 2))).StatusCode);
        var after = (await TestApp.Read<List<CampaignDto>>(await app.Anonymous().GetAsync("/api/campaigns"))).Single();
        Assert.Equal(1_245_000, after.RaisedCents);
        Assert.Equal(37, after.DonorCount);
        Assert.Equal(pub.RaisedUpdatedAt, after.RaisedUpdatedAt);

        // Einzelspenden (späterer Import) kommen zum eingetragenen Stand hinzu; JSON-Felder in camelCase.
        await admin.PostAsJsonAsync("/api/admin/donations", new DonationInput(c.Id, 5_000, null, null));
        var json = await app.Anonymous().GetStringAsync("/api/campaigns");
        Assert.Contains("\"raisedCents\":1250000", json);
        Assert.Contains("\"donorCount\":38", json);
        Assert.Contains("\"raisedUpdatedAt\":", json);
    }

    [Fact]
    public async Task Campaign_total_and_count_come_from_recorded_donations()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var c = await TestApp.Read<CampaignDto>(await admin.PostAsJsonAsync("/api/admin/campaigns", new CampaignInput("Küche", null, 2_000_000, null, true, null)));
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/donations", new DonationInput(c.Id, 0, null, null))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/donations", new DonationInput(Guid.NewGuid(), 500, null, null))).StatusCode);
        var d1 = await TestApp.Read<DonationDto>(await admin.PostAsJsonAsync("/api/admin/donations", new DonationInput(c.Id, 5_000_00, null, "Sammlung")));
        await admin.PostAsJsonAsync("/api/admin/donations", new DonationInput(c.Id, 2_550, null, null));
        await admin.PostAsJsonAsync("/api/admin/donations", new DonationInput(null, 10_000, null, null)); // allgemein, zählt bei keiner Aktion

        var pub = (await TestApp.Read<List<CampaignDto>>(await app.Anonymous().GetAsync("/api/campaigns"))).Single();
        Assert.Equal(502_550, pub.RaisedCents);
        Assert.Equal(2, pub.DonorCount);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/admin/donations/{d1.Id}")).StatusCode);
        Assert.Equal(2_550, (await TestApp.Read<List<CampaignDto>>(await app.Anonymous().GetAsync("/api/campaigns"))).Single().RaisedCents);
        Assert.Equal(HttpStatusCode.Forbidden, (await (await app.ActiveMemberAsync("m@test.example")).Item1.PostAsJsonAsync("/api/admin/donations", new DonationInput(null, 100, null, null))).StatusCode);
    }

    [Fact]
    public async Task Admin_cannot_change_own_account_and_only_active_members_become_admin()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var me = await TestApp.Read<ProfileDto>(await admin.GetAsync("/api/me"));
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync($"/api/admin/members/{me.Id}/status", new StatusInput(MemberStatus.Blocked), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync($"/api/admin/members/{me.Id}/role", new RoleInput(UserRole.Member), TestApp.Json)).StatusCode);
        var (_, pending) = await app.RegisterAsync("p@test.example");
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync($"/api/admin/members/{pending.Id}/role", new RoleInput(UserRole.Admin), TestApp.Json)).StatusCode);
    }

    [Fact]
    public async Task Summary_counts_members_and_pending()
    {
        using var app = new TestApp();
        await app.ActiveMemberAsync("a@test.example");
        await app.RegisterAsync("b@test.example");
        var s = await TestApp.Read<SummaryDto>(await (await app.LoginAdminAsync()).GetAsync("/api/admin/summary"));
        Assert.Equal((2, 1), (s.Members, s.Pending)); // Admin und ein aktives Mitglied; ein Wartender
    }
}
