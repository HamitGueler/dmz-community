using System.Net;
using System.Net.Http.Json;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Endpoints;
using DMZ.Community.Api.Services;

namespace DMZ.Community.Api.Tests;

public class PushAndInfoTests
{
    [Fact]
    public async Task Device_token_must_look_like_an_expo_token()
    {
        using var app = new TestApp();
        Assert.Equal(HttpStatusCode.BadRequest, (await app.Anonymous().PostAsJsonAsync("/api/devices", new DeviceInput("irgendwas"))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await app.Anonymous().PostAsJsonAsync("/api/devices", new DeviceInput("ExponentPushToken[abc]"))).StatusCode);
    }

    [Fact]
    public async Task Public_posts_notify_every_device_and_member_posts_only_devices_of_active_members()
    {
        using var app = new TestApp();
        await app.Anonymous().PostAsJsonAsync("/api/devices", new DeviceInput("ExponentPushToken[gast]"));
        var (pending, _) = await app.RegisterAsync("p@test.example");
        await pending.PostAsJsonAsync("/api/devices", new DeviceInput("ExponentPushToken[wartend]"));
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        await member.PostAsJsonAsync("/api/devices", new DeviceInput("ExponentPushToken[mitglied]"));

        var admin = await app.LoginAdminAsync();
        await admin.PostAsJsonAsync("/api/admin/posts", new PostInput(PostKind.News, "Für alle", "", Visibility.Public, null, null, null, null, null, true), TestApp.Json);
        await admin.PostAsJsonAsync("/api/admin/posts", new PostInput(PostKind.News, "Intern", "", Visibility.Members, null, null, null, null, null, true), TestApp.Json);
        await admin.PostAsJsonAsync("/api/admin/posts", new PostInput(PostKind.News, "Ohne Push", "", Visibility.Public, null, null, null, null, null, false), TestApp.Json);

        Assert.Equal(2, app.Push.Sent.Count);
        Assert.Equal(["ExponentPushToken[gast]", "ExponentPushToken[mitglied]", "ExponentPushToken[wartend]"], app.Push.Sent[0].Tokens.OrderBy(t => t));
        Assert.Equal(["ExponentPushToken[mitglied]"], app.Push.Sent[1].Tokens);
    }

    [Fact]
    public async Task Health_is_open()
    {
        using var app = new TestApp();
        Assert.Equal(HttpStatusCode.OK, (await app.Anonymous().GetAsync("/health")).StatusCode);
    }
}
