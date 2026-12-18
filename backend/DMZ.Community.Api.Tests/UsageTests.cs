using System.Net;
using System.Net.Http.Json;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Endpoints;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DMZ.Community.Api.Tests;

/// <summary>Nutzungsstatistik (README, Abschnitt 20): nur anonyme Tageszähler, Ansicht nur für Admins.</summary>
public class UsageTests
{
    static object Send(params (string Name, int Count, Guid? Ref)[] items) => new { events = items.Select(i => new { name = i.Name, count = i.Count, @ref = i.Ref }) };

    static async Task<UsageReportDto> ReportAsync(HttpClient admin, int months = 6)
    {
        var res = await admin.GetAsync($"/api/admin/usage?months={months}");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        return await TestApp.Read<UsageReportDto>(res);
    }

    [Fact]
    public async Task Counts_from_several_sends_add_up_per_month_and_only_admins_can_see_them()
    {
        using var app = new TestApp();
        app.Time.Now = new DateTimeOffset(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
        var anon = app.Anonymous();
        Assert.Equal(HttpStatusCode.NoContent, (await anon.PostAsJsonAsync("/api/usage", Send(("appOpen", 2, null), ("quranOpen", 1, null)))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await anon.PostAsJsonAsync("/api/usage", Send(("appOpen", 3, null), ("appOpen", 1, null)))).StatusCode);
        app.Time.Now = new DateTimeOffset(2026, 11, 3, 12, 0, 0, TimeSpan.Zero);
        await anon.PostAsJsonAsync("/api/usage", Send(("appOpen", 7, null)));
        app.Time.Now = new DateTimeOffset(2026, 12, 18, 12, 0, 0, TimeSpan.Zero);

        var report = await ReportAsync(await app.LoginAdminAsync(), 3);
        Assert.Equal(["2026-10", "2026-11", "2026-12"], report.Months.Select(m => m.Month));
        Assert.Empty(report.Months[0].Counts);
        Assert.Equal(7, report.Months[1].Counts["appOpen"]);
        Assert.Equal(6, report.Months[2].Counts["appOpen"]);
        Assert.Equal(1, report.Months[2].Counts["quranOpen"]);
        Assert.Equal(new DateOnly(2026, 10, 1), report.From);

        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(HttpStatusCode.Forbidden, (await member.GetAsync("/api/admin/usage")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync("/api/admin/usage")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await member.DeleteAsync("/api/admin/usage")).StatusCode);
    }

    [Fact]
    public async Task Unknown_events_bad_counts_and_oversized_sends_are_rejected_and_nothing_is_stored()
    {
        using var app = new TestApp();
        var anon = app.Anonymous();
        Assert.Equal(HttpStatusCode.BadRequest, (await anon.PostAsJsonAsync("/api/usage", Send(("appOpen", 1, null), ("email:a@b.de", 1, null)))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await anon.PostAsJsonAsync("/api/usage", Send(("appOpen", 0, null)))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await anon.PostAsJsonAsync("/api/usage", Send(("appOpen", 201, null)))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await anon.PostAsJsonAsync("/api/usage", Send(Enumerable.Repeat(("appOpen", 1, (Guid?)null), 41).ToArray()))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await anon.PostAsJsonAsync("/api/usage", new { events = Array.Empty<object>() })).StatusCode);

        using var scope = app.Services.CreateScope();
        Assert.Equal(0, await scope.ServiceProvider.GetRequiredService<AppDb>().Usage.CountAsync());
    }

    [Fact]
    public async Task Views_and_link_opens_are_listed_per_post_and_campaign_and_made_up_ids_lose_their_reference()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var post = await TestApp.Read<PostDto>(await admin.PostAsJsonAsync("/api/admin/posts",
            new PostInput(PostKind.News, "Basar", "", Visibility.Public, null, null, null, null, null, false), TestApp.Json));
        var campaign = await TestApp.Read<CampaignDto>(await admin.PostAsJsonAsync("/api/admin/campaigns", new CampaignInput("Neue Küche", null, 100_000, null, true, null), TestApp.Json));
        var made = Guid.NewGuid();

        var anon = app.Anonymous();
        (await anon.PostAsJsonAsync("/api/usage", Send(("postView", 3, post.Id), ("linkOpen", 1, post.Id), ("videoOpen", 1, post.Id),
            ("campaignView", 5, campaign.Id), ("postView", 2, made), ("appOpen", 1, post.Id)))).EnsureSuccessStatusCode();

        var report = await ReportAsync(admin);
        var month = report.Months[^1].Counts;
        Assert.Equal(5, month["postView"]);
        Assert.Equal(1, month["appOpen"]);
        Assert.Equal(2, report.Top.Count);
        Assert.Equal(("campaign", "Neue Küche", 5, 0), (report.Top[0].Kind, report.Top[0].Title, report.Top[0].Views, report.Top[0].Opens));
        Assert.Equal(("post", "Basar", 3, 2), (report.Top[1].Kind, report.Top[1].Title, report.Top[1].Views, report.Top[1].Opens));

        // Ein Bezug bei einem Ereignis ohne Bezug (appOpen) wird nicht gespeichert.
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        Assert.Equal(Guid.Empty, (await db.Usage.SingleAsync(u => u.Name == "appOpen")).Ref);
        Assert.False(await db.Usage.AnyAsync(u => u.Ref == made));
    }

    [Fact]
    public async Task The_day_is_the_berlin_day_and_old_days_are_removed()
    {
        using var app = new TestApp();
        var anon = app.Anonymous();
        app.Time.Now = new DateTimeOffset(2024, 1, 10, 12, 0, 0, TimeSpan.Zero);
        await anon.PostAsJsonAsync("/api/usage", Send(("appOpen", 1, null)));
        // 23:30 UTC am 31. Dezember ist in Berlin schon der 1. Januar.
        app.Time.Now = new DateTimeOffset(2026, 12, 31, 23, 30, 0, TimeSpan.Zero);
        await anon.PostAsJsonAsync("/api/usage", Send(("duaView", 1, null)));

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        var rows = await db.Usage.ToListAsync();
        Assert.Equal(new DateOnly(2027, 1, 1), Assert.Single(rows).Day);
    }

    [Fact]
    public async Task Reset_removes_all_counts()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        await app.Anonymous().PostAsJsonAsync("/api/usage", Send(("appOpen", 4, null)));
        Assert.Equal(4, (await ReportAsync(admin)).Months[^1].Counts["appOpen"]);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync("/api/admin/usage")).StatusCode);
        Assert.Empty((await ReportAsync(admin)).Months[^1].Counts);
    }

    [Fact]
    public async Task Counts_carry_no_person_device_or_address_even_when_a_signed_in_member_sends_them()
    {
        using var app = new TestApp();
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        member.DefaultRequestHeaders.Add("X-Device-Id", "geraet-123");
        (await member.PostAsJsonAsync("/api/usage", Send(("appOpen", 1, null)))).EnsureSuccessStatusCode();

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        // Die Tabelle hat nur diese vier Spalten; wer eine weitere ergänzt, muss die Datenschutzprüfung (README, Abschnitt 20) neu machen.
        Assert.Equal(["Count", "Day", "Name", "Ref"], db.Model.FindEntityType(typeof(UsageCount))!.GetProperties().Select(p => p.Name).Order());
    }
}
