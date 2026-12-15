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

    static async Task<List<SpecialDays.Day>> Special(TestApp app, string from, string to) =>
        await TestApp.Read<List<SpecialDays.Day>>(await app.Anonymous().GetAsync($"/api/special-days?from={from}&to={to}"));

    [Fact]
    public async Task Special_days_follow_the_hijri_calendar()
    {
        using var app = new TestApp();
        // Aus dem Gebetszeiten-Test bekannt: 14.12.2026 ist der 5. Radschab 1448, also fallen die Weißen Tage auf den 22. bis 24.12.2026.
        var days = await Special(app, "2026-12-20", "2026-12-26");
        Assert.Equal(["2026-12-22", "2026-12-23", "2026-12-24"], days.Where(d => d.Id == "white-days").Select(d => d.Date).ToArray());
        Assert.Contains(days, d => d.Id == "mon-thu" && d.Date == "2026-12-21");   // Montag
        Assert.Contains(days, d => d.Id == "mon-thu" && d.Date == "2026-12-24");   // Donnerstag
        Assert.Contains(days, d => d.Id == "friday" && d.Date == "2026-12-25");
        Assert.Equal(days.Select(d => d.Date).OrderBy(x => x), days.Select(d => d.Date));
    }

    [Fact]
    public async Task Special_days_cover_the_yearly_events_once_each()
    {
        using var app = new TestApp();
        var year = await Special(app, "2027-01-01", "2027-12-31");
        foreach (var id in new[] { "ramadan", "eid-fitr", "arafah", "eid-adha", "ashura" })
            Assert.Single(year, d => d.Id == id);
        Assert.Equal(6, year.Count(d => d.Id == "shawwal-six"));
        Assert.InRange(year.Count(d => d.Id == "last-ten"), 9, 10);   // Ramadan hat 29 oder 30 Tage
        // Zuckerfest liegt 29 oder 30 Tage nach Ramadan-Beginn
        var span = DateOnly.Parse(year.Single(d => d.Id == "eid-fitr").Date).DayNumber - DateOnly.Parse(year.Single(d => d.Id == "ramadan").Date).DayNumber;
        Assert.InRange(span, 29, 30);
        // Aschura liegt rund zehn Tage nach Neujahr
        Assert.Equal(9, DateOnly.Parse(year.Single(d => d.Id == "ashura").Date).DayNumber - DateOnly.Parse(year.Single(d => d.Id == "new-year").Date).DayNumber);
    }

    [Fact]
    public async Task No_fasting_advice_on_eid_and_in_ramadan_white_days()
    {
        using var app = new TestApp();
        var year = await Special(app, "2027-01-01", "2027-12-31");
        var eidFitr = year.Single(d => d.Id == "eid-fitr").Date;
        var eidAdha = DateOnly.Parse(year.Single(d => d.Id == "eid-adha").Date);
        Assert.DoesNotContain(year, d => d.Date == eidFitr && d.Kind == "fasten");
        for (var i = 0; i <= 3; i++)
            Assert.DoesNotContain(year, d => d.Date == eidAdha.AddDays(i).ToString("yyyy-MM-dd") && d.Kind == "fasten");
        var ramadan = DateOnly.Parse(year.Single(d => d.Id == "ramadan").Date);
        Assert.DoesNotContain(year, d => d.Id == "white-days" && DateOnly.Parse(d.Date) >= ramadan && DateOnly.Parse(d.Date) < DateOnly.Parse(eidFitr));
    }

    [Fact]
    public async Task Special_days_validate_the_range()
    {
        using var app = new TestApp();
        Assert.Equal(HttpStatusCode.BadRequest, (await app.Anonymous().GetAsync("/api/special-days?from=2026-12-01&to=2028-12-01")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await app.Anonymous().GetAsync("/api/special-days?from=morgen")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await app.Anonymous().GetAsync("/api/special-days")).StatusCode);
    }
}
