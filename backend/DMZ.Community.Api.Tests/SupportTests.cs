using System.Net;
using System.Net.Http.Json;
using DMZ.Community.Api.Data;
using DMZ.Community.Api.Endpoints;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DMZ.Community.Api.Tests;

/// <summary>Freiwillige App-Unterstützung (README, Abschnitt 21): anonyme Meldungen, Name nur mit Zustimmung, Statistik für Admin und Kasse.</summary>
public class SupportTests
{
    static async Task<SupportReportDto> ReportAsync(HttpClient c, int months = 12)
    {
        var res = await c.GetAsync($"/api/admin/support?months={months}");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        return await TestApp.Read<SupportReportDto>(res);
    }

    static Task<HttpResponseMessage> Pledge(HttpClient c, Guid id, int cents, string via = "webform", bool share = false) =>
        c.PutAsJsonAsync($"/api/support/pledges/{id}", new SupportPledgeInput(cents, via, share));

    [Fact]
    public async Task Anonymous_pledges_count_without_names_and_only_admin_or_cash_can_see_the_report()
    {
        using var app = new TestApp();
        app.Time.Now = new DateTimeOffset(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
        var anon = app.Anonymous();
        Assert.Equal(HttpStatusCode.NoContent, (await Pledge(anon, Guid.NewGuid(), 199)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await Pledge(anon, Guid.NewGuid(), 500, "standingOrder")).StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync("/api/admin/support")).StatusCode);
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(HttpStatusCode.Forbidden, (await member.GetAsync("/api/admin/support")).StatusCode);

        var r = await ReportAsync(await app.LoginAdminAsync());
        Assert.Equal(2, r.Active);
        Assert.Equal(699, r.MonthlyCents);
        Assert.Equal(349, r.AverageCents);
        Assert.Equal(2, r.Anonymous);
        Assert.Equal(1, r.ByVia["webform"]);
        Assert.Equal(1, r.ByVia["standingOrder"]);
        Assert.Empty(r.Supporters);
        Assert.Equal(12, r.Months.Count);
        Assert.Equal(new SupportMonthDto("2026-12", 2, 2, 0, 699), r.Months[^1]);
    }

    [Fact]
    public async Task A_name_is_stored_only_when_a_signed_in_person_chooses_it()
    {
        using var app = new TestApp();
        var (member, profile) = await app.ActiveMemberAsync("name@test.example");
        var id = Guid.NewGuid();
        // Ohne Anmeldung hilft "share" nichts.
        await Pledge(app.Anonymous(), Guid.NewGuid(), 300, share: true);
        await Pledge(member, id, 999, share: false);
        var admin = await app.LoginAdminAsync();
        Assert.Empty((await ReportAsync(admin)).Supporters);

        await Pledge(member, id, 999, share: true);
        var r = await ReportAsync(admin);
        var s = Assert.Single(r.Supporters);
        Assert.Equal(profile.DisplayName, s.Name);
        Assert.Null(s.Id); // App-Meldungen lassen sich in der Verwaltung nicht bearbeiten.
        Assert.Equal(1, r.Anonymous);

        // Zurück auf anonym entfernt den Namen wieder.
        await Pledge(member, id, 999, share: false);
        Assert.Empty((await ReportAsync(admin)).Supporters);
    }

    [Fact]
    public async Task Changing_and_ending_updates_the_months_and_ending_twice_is_harmless()
    {
        using var app = new TestApp();
        app.Time.Now = new DateTimeOffset(2026, 10, 5, 12, 0, 0, TimeSpan.Zero);
        var anon = app.Anonymous();
        var id = Guid.NewGuid();
        await Pledge(anon, id, 199);
        app.Time.Now = new DateTimeOffset(2026, 11, 3, 12, 0, 0, TimeSpan.Zero);
        await Pledge(anon, id, 400);
        app.Time.Now = new DateTimeOffset(2026, 12, 2, 12, 0, 0, TimeSpan.Zero);
        Assert.Equal(HttpStatusCode.NoContent, (await anon.DeleteAsync($"/api/support/pledges/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await anon.DeleteAsync($"/api/support/pledges/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await anon.DeleteAsync($"/api/support/pledges/{Guid.NewGuid()}")).StatusCode);

        var r = await ReportAsync(await app.LoginAdminAsync(), 3);
        Assert.Equal(0, r.Active);
        Assert.Equal(["2026-10", "2026-11", "2026-12"], r.Months.Select(m => m.Month));
        Assert.Equal(new SupportMonthDto("2026-10", 1, 1, 0, 400), r.Months[0]);
        Assert.Equal(new SupportMonthDto("2026-11", 1, 0, 0, 400), r.Months[1]);
        Assert.Equal(new SupportMonthDto("2026-12", 0, 0, 1, 0), r.Months[2]);

        // Wieder melden mit derselben Kennung beginnt neu.
        await Pledge(anon, id, 250);
        Assert.Equal(1, (await ReportAsync(await app.LoginAdminAsync(), 1)).Active);
    }

    [Theory]
    [InlineData(198, "webform")]
    [InlineData(100_001, "webform")]
    [InlineData(500, "paypal")]
    [InlineData(500, null)]
    [InlineData(500, "other")]
    public async Task Invalid_pledges_are_rejected(int cents, string? via)
    {
        using var app = new TestApp();
        Assert.Equal(HttpStatusCode.BadRequest, (await app.Anonymous().PutAsJsonAsync($"/api/support/pledges/{Guid.NewGuid()}", new SupportPledgeInput(cents, via))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await app.Anonymous().PutAsJsonAsync($"/api/support/pledges/{Guid.Empty}", new SupportPledgeInput(500, "webform"))).StatusCode);
    }

    [Fact]
    public async Task Admin_and_cash_can_enter_edit_and_delete_supporters_the_app_cannot_touch_them()
    {
        using var app = new TestApp();
        app.Time.Now = new DateTimeOffset(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
        var admin = await app.LoginAdminAsync();
        var (cash, cashProfile) = await app.ActiveMemberAsync("kasse@test.example");
        (await admin.PostAsJsonAsync($"/api/admin/members/{cashProfile.Id}/role", new RoleInput(DMZ.Community.Api.Domain.UserRole.Treasurer), TestApp.Json)).EnsureSuccessStatusCode();

        var res = await cash.PostAsJsonAsync("/api/admin/support", new SupporterInput(1000, "standingOrder", new DateOnly(2026, 11, 1), null, "  A. K.  "));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var id = (await res.Content.ReadFromJsonAsync<IdDto>(TestApp.Json))!.Id;

        var r = await ReportAsync(admin);
        var s = Assert.Single(r.Supporters);
        Assert.Equal(("A. K.", id, "admin"), (s.Name, s.Id!.Value, s.Source));
        Assert.Equal(1, r.FromAdmin);

        // Aus der App lässt sich ein Eintrag der Verwaltung nicht überschreiben oder beenden.
        Assert.Equal(HttpStatusCode.NotFound, (await Pledge(app.Anonymous(), id, 199)).StatusCode);
        await app.Anonymous().DeleteAsync($"/api/support/pledges/{id}");
        Assert.Equal(1, (await ReportAsync(admin)).Active);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/api/admin/support/{id}", new SupporterInput(1000, "standingOrder", new DateOnly(2026, 11, 1), new DateOnly(2026, 12, 1), null))).StatusCode);
        r = await ReportAsync(admin);
        Assert.Equal(0, r.Active);
        Assert.Equal("", Assert.Single(r.Supporters).Name);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/admin/support/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync($"/api/admin/support/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync($"/api/admin/support/{id}", new SupporterInput(500, "other", new DateOnly(2026, 11, 1), null, null))).StatusCode);
    }

    [Theory]
    [InlineData(150, "other", "2026-11-01", null, null)]
    [InlineData(500, "bitcoin", "2026-11-01", null, null)]
    [InlineData(500, "other", "2026-12-11", null, null)]
    [InlineData(500, "other", "2026-11-01", "2026-10-01", null)]
    [InlineData(500, "other", "2026-11-01", "2026-12-11", null)]
    [InlineData(500, "other", "2026-11-01", null, "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx")]
    public async Task Invalid_admin_entries_are_rejected(int cents, string via, string start, string? end, string? label)
    {
        using var app = new TestApp();
        app.Time.Now = new DateTimeOffset(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
        var admin = await app.LoginAdminAsync();
        var input = new SupporterInput(cents, via, DateOnly.Parse(start), end is null ? null : DateOnly.Parse(end), label);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/support", input)).StatusCode);
    }

    [Fact]
    public async Task Ended_pledges_are_deleted_after_25_months_and_the_table_has_no_device_or_payment_column()
    {
        using var app = new TestApp();
        app.Time.Now = new DateTimeOffset(2024, 1, 10, 12, 0, 0, TimeSpan.Zero);
        var anon = app.Anonymous();
        var old = Guid.NewGuid();
        await Pledge(anon, old, 199);
        await anon.DeleteAsync($"/api/support/pledges/{old}");
        app.Time.Now = new DateTimeOffset(2026, 3, 1, 12, 0, 0, TimeSpan.Zero);
        await Pledge(anon, Guid.NewGuid(), 199);

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        Assert.False(await db.SupportPledges.AnyAsync(x => x.Id == old));
        var columns = db.Model.FindEntityType(typeof(DMZ.Community.Api.Domain.SupportPledge))!.GetProperties().Select(p => p.Name).Order();
        // Wer eine Spalte ergänzt, muss die Datenschutzprüfung (README, Abschnitt 21) neu machen.
        Assert.Equal(["AmountCents", "EndedOn", "Id", "Label", "Source", "StartedOn", "UpdatedAt", "UserId", "Via"], columns);
    }

    sealed record IdDto(Guid Id);
}
