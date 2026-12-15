using System.Net;
using System.Net.Http.Json;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Endpoints;

namespace DMZ.Community.Api.Tests;

/// <summary>Kernregel: öffentlich sieht jeder, „nur Mitglieder“ nur angemeldete, aktive Mitglieder.</summary>
public class VisibilityTests
{
    static PostInput Input(string title, Visibility v, PostKind kind = PostKind.News, DateTimeOffset? starts = null) =>
        new(kind, title, "Text", v, starts, null, null, null, null, false);

    static async Task Publish(HttpClient admin, params PostInput[] posts)
    {
        foreach (var p in posts) (await admin.PostAsJsonAsync("/api/admin/posts", p, TestApp.Json)).EnsureSuccessStatusCode();
    }

    static async Task<string[]> Titles(HttpClient c, string url = "/api/posts") =>
        (await TestApp.Read<List<PostDto>>(await c.GetAsync(url))).Select(p => p.Title).OrderBy(t => t).ToArray();

    [Fact]
    public async Task Anonymous_sees_only_public_posts()
    {
        using var app = new TestApp();
        await Publish(await app.LoginAdminAsync(), Input("A öffentlich", Visibility.Public), Input("B intern", Visibility.Members));
        Assert.Equal(["A öffentlich"], await Titles(app.Anonymous()));
    }

    [Fact]
    public async Task Pending_member_sees_only_public_posts_until_approved_and_the_same_token_then_works()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        await Publish(admin, Input("A öffentlich", Visibility.Public), Input("B intern", Visibility.Members));
        var (member, profile) = await app.RegisterAsync("neu@test.example");
        Assert.Equal(MemberStatus.Pending, profile.Status);
        Assert.Equal(["A öffentlich"], await Titles(member));

        (await admin.PostAsJsonAsync($"/api/admin/members/{profile.Id}/status", new StatusInput(MemberStatus.Active), TestApp.Json)).EnsureSuccessStatusCode();
        Assert.Equal(["A öffentlich", "B intern"], await Titles(member));
    }

    [Fact]
    public async Task Blocking_a_member_takes_effect_immediately()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        await Publish(admin, Input("B intern", Visibility.Members));
        var (member, profile) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(["B intern"], await Titles(member));
        (await admin.PostAsJsonAsync($"/api/admin/members/{profile.Id}/status", new StatusInput(MemberStatus.Blocked), TestApp.Json)).EnsureSuccessStatusCode();
        Assert.Empty(await Titles(member));
    }

    [Fact]
    public async Task Calendar_applies_the_same_visibility_and_range()
    {
        using var app = new TestApp();
        var day = new DateTimeOffset(2027, 1, 10, 18, 0, 0, TimeSpan.Zero);
        await Publish(await app.LoginAdminAsync(),
            Input("Öffentlicher Termin", Visibility.Public, PostKind.Event, day),
            Input("Unterrichtskreis", Visibility.Members, PostKind.Event, day.AddHours(1)),
            Input("Zu spät", Visibility.Public, PostKind.Event, day.AddDays(40)),
            Input("Kein Termin", Visibility.Public));
        var url = "/api/events?from=2027-01-01T00:00:00Z&to=2027-02-01T00:00:00Z";
        Assert.Equal(["Öffentlicher Termin"], await Titles(app.Anonymous(), url));
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(["Öffentlicher Termin", "Unterrichtskreis"], await Titles(member, url));
    }

    const string Device = "device-0123456789abcdef";

    static async Task<HttpResponseMessage> React(HttpClient c, Guid id, string? device = null)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, $"/api/posts/{id}/reaction");
        if (device is not null) req.Headers.Add("X-Device-Id", device);
        return await c.SendAsync(req);
    }

    [Fact]
    public async Task Guests_can_react_with_a_device_id_on_public_posts_and_it_toggles()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var created = await TestApp.Read<PostDto>(await admin.PostAsJsonAsync("/api/admin/posts", Input("Hochzeit", Visibility.Public, PostKind.Family), TestApp.Json));

        Assert.Equal(HttpStatusCode.BadRequest, (await React(app.Anonymous(), created.Id)).StatusCode);          // ohne Geräte-ID
        Assert.Equal(HttpStatusCode.BadRequest, (await React(app.Anonymous(), created.Id, "kurz")).StatusCode);   // ungültig
        Assert.Equal(HttpStatusCode.OK, (await React(app.Anonymous(), created.Id, Device)).StatusCode);

        var req = new HttpRequestMessage(HttpMethod.Get, "/api/posts");
        req.Headers.Add("X-Device-Id", Device);
        var mine = await TestApp.Read<List<PostDto>>(await app.Anonymous().SendAsync(req));
        Assert.Equal(1, mine[0].ReactionCount);
        Assert.True(mine[0].Reacted);
        var other = await TestApp.Read<List<PostDto>>(await app.Anonymous().GetAsync("/api/posts"));
        Assert.Equal(1, other[0].ReactionCount);
        Assert.False(other[0].Reacted);

        await React(app.Anonymous(), created.Id, Device);
        Assert.Equal(0, (await TestApp.Read<List<PostDto>>(await app.Anonymous().GetAsync("/api/posts")))[0].ReactionCount);
    }

    [Fact]
    public async Task Guests_and_pending_cannot_react_on_members_only_posts_but_active_members_can()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var created = await TestApp.Read<PostDto>(await admin.PostAsJsonAsync("/api/admin/posts", Input("Gemeindereise", Visibility.Members, PostKind.Event, DateTimeOffset.UtcNow.AddDays(10)), TestApp.Json));

        Assert.Equal(HttpStatusCode.NotFound, (await React(app.Anonymous(), created.Id, Device)).StatusCode);
        var (pending, _) = await app.RegisterAsync("p@test.example");
        Assert.Equal(HttpStatusCode.NotFound, (await React(pending, created.Id, Device)).StatusCode);

        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(HttpStatusCode.OK, (await React(member, created.Id)).StatusCode);   // Konto genügt, keine Geräte-ID nötig
        var list = await TestApp.Read<List<PostDto>>(await member.GetAsync("/api/posts"));
        Assert.Equal(1, list[0].ReactionCount);
        Assert.True(list[0].Reacted);
    }
}
