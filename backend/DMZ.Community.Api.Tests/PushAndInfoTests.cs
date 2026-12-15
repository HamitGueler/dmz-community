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
    public async Task Prayer_times_for_a_winter_day_in_berlin_are_plausible_and_ordered()
    {
        using var app = new TestApp();
        var day = await TestApp.Read<PrayerTimes.Day>(await app.Anonymous().GetAsync("/api/prayer-times?date=2026-12-14"));
        string T(string id) => day.Times.Single(t => t.Id == id).Time;
        Assert.InRange(TimeOnly.Parse(T("sunrise")), new TimeOnly(7, 50), new TimeOnly(8, 20));
        Assert.InRange(TimeOnly.Parse(T("maghrib")), new TimeOnly(15, 35), new TimeOnly(16, 10));
        Assert.InRange(TimeOnly.Parse(T("dhuhr")), new TimeOnly(11, 50), new TimeOnly(12, 20));
        Assert.Equal(day.Times.Select(t => t.Time).OrderBy(x => x), day.Times.Select(t => t.Time));
        Assert.Contains("1448", day.Hijri);
    }

    [Fact]
    public async Task Prayer_times_in_midsummer_still_have_fajr_and_isha()
    {
        using var app = new TestApp();
        var day = await TestApp.Read<PrayerTimes.Day>(await app.Anonymous().GetAsync("/api/prayer-times?date=2026-06-21"));
        Assert.All(day.Times, t => Assert.Matches(@"^\d\d:\d\d$", t.Time));
        Assert.InRange(TimeOnly.Parse(day.Times[0].Time), new TimeOnly(1, 0), new TimeOnly(3, 30));
        Assert.InRange(TimeOnly.Parse(day.Times[5].Time), new TimeOnly(22, 0), new TimeOnly(23, 59));
    }

    [Fact]
    public async Task Prayer_times_reject_a_bad_date()
    {
        using var app = new TestApp();
        Assert.Equal(HttpStatusCode.BadRequest, (await app.Anonymous().GetAsync("/api/prayer-times?date=14.12.2026")).StatusCode);
    }

    [Fact]
    public async Task Health_is_open()
    {
        using var app = new TestApp();
        Assert.Equal(HttpStatusCode.OK, (await app.Anonymous().GetAsync("/health")).StatusCode);
    }

    [Fact]
    public async Task Prayer_times_accept_a_berlin_location_and_refuse_others()
    {
        using var app = new TestApp();
        var mitte = await TestApp.Read<PrayerTimes.Day>(await app.Anonymous().GetAsync("/api/prayer-times?date=2026-12-14"));
        var spandau = await TestApp.Read<PrayerTimes.Day>(await app.Anonymous().GetAsync("/api/prayer-times?date=2026-12-14&lat=52.535&lon=13.20"));
        // Spandau liegt rund 0,2° westlich: die Zeiten kommen etwa eine Minute später
        Assert.True(spandau.Times[2].At > mitte.Times[2].At);
        Assert.True((spandau.Times[2].At - mitte.Times[2].At).TotalMinutes < 3);
        Assert.Equal(HttpStatusCode.BadRequest, (await app.Anonymous().GetAsync("/api/prayer-times?lat=48.1&lon=11.5")).StatusCode);   // München
        Assert.Equal(HttpStatusCode.BadRequest, (await app.Anonymous().GetAsync("/api/prayer-times?lat=52.5")).StatusCode);            // lon fehlt
    }
}
