using System.Net;
using System.Net.Http.Json;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Endpoints;
using DMZ.Community.Api.Services;

namespace DMZ.Community.Api.Tests;

/// <summary>Gemeinde-Challenges (README, Abschnitt 19): Sichtbarkeit, Beitragen, Korrigieren, Ziel erreicht, Entwürfe.</summary>
public class ChallengeTests
{
    static ChallengeInput Input(string title = "1000 Seiten in drei Wochen", long goal = 1000, Visibility v = Visibility.Public,
        DateTimeOffset? starts = null, DateTimeOffset? ends = null, bool notifyOnGoal = false, bool draft = false, bool notify = false, int? version = null) =>
        new(title, null, "Seiten", goal, starts, ends ?? DateTimeOffset.UtcNow.AddDays(21), v, false, notifyOnGoal, version, notify, draft);

    static async Task<ChallengeDto> Create(HttpClient admin, ChallengeInput input)
    {
        var res = await admin.PostAsJsonAsync("/api/admin/challenges", input, TestApp.Json);
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        return await TestApp.Read<ChallengeDto>(res);
    }

    static Task<HttpResponseMessage> Add(HttpClient c, Guid id, int amount) =>
        c.PostAsJsonAsync($"/api/challenges/{id}/entries", new EntryInput(amount), TestApp.Json);

    [Fact]
    public async Task Members_only_challenge_and_drafts_are_hidden()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        await Create(admin, Input("Öffentlich"));
        await Create(admin, Input("Intern", v: Visibility.Members));
        await Create(admin, Input("Entwurf", draft: true));
        var (pending, _) = await app.RegisterAsync("neu@test.example");
        var (member, _) = await app.ActiveMemberAsync("m@test.example");

        static async Task<string[]> Titles(HttpClient c) => (await TestApp.Read<List<ChallengeDto>>(await c.GetAsync("/api/challenges"))).Select(x => x.Title).Order().ToArray();
        Assert.Equal(["Öffentlich"], await Titles(app.Anonymous()));
        Assert.Equal(["Öffentlich"], await Titles(pending));
        Assert.Equal(["Intern", "Öffentlich"], await Titles(member));
        var all = await TestApp.Read<List<ChallengeDto>>(await admin.GetAsync("/api/admin/challenges"));
        Assert.Equal(3, all.Count);
    }

    [Fact]
    public async Task Only_active_members_contribute_and_everyone_sees_only_the_total()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var c = await Create(admin, Input());
        var (pending, _) = await app.RegisterAsync("neu@test.example");
        var (a, _) = await app.ActiveMemberAsync("a@test.example");
        var (b, _) = await app.ActiveMemberAsync("b@test.example");

        Assert.Equal(HttpStatusCode.Forbidden, (await Add(app.Anonymous(), c.Id, 5)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Add(pending, c.Id, 5)).StatusCode);

        // Mehrmals hintereinander eintragen addiert.
        await Add(a, c.Id, 5);
        var mine = await TestApp.Read<ChallengeDto>(await Add(a, c.Id, 5));
        Assert.Equal(10, mine.Mine);
        Assert.Equal(5, mine.MyLast!.Amount);
        await Add(b, c.Id, 20);

        var guest = await TestApp.Read<ChallengeDto>(await app.Anonymous().GetAsync($"/api/challenges/{c.Id}"));
        Assert.Equal(30, guest.Total);
        Assert.Equal(2, guest.Participants);
        Assert.Equal(0, guest.Mine);
        Assert.Null(guest.MyLast);
        Assert.False(guest.CanContribute);
        var asB = await TestApp.Read<ChallengeDto>(await b.GetAsync($"/api/challenges/{c.Id}"));
        Assert.Equal(20, asB.Mine);
        Assert.True(asB.CanContribute);
        Assert.Equal("running", asB.State);
    }

    [Fact]
    public async Task Members_can_correct_and_undo_only_their_own_entries()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var c = await Create(admin, Input());
        var (a, _) = await app.ActiveMemberAsync("a@test.example");
        var (b, _) = await app.ActiveMemberAsync("b@test.example");
        await Add(a, c.Id, 3);
        var last = (await TestApp.Read<ChallengeDto>(await Add(a, c.Id, 50))).MyLast!;

        // Tippfehler korrigieren: 50 → 5.
        var fixedDto = await TestApp.Read<ChallengeDto>(await a.PutAsJsonAsync($"/api/challenges/{c.Id}/entries/{last.Id}", new EntryInput(5), TestApp.Json));
        Assert.Equal(8, fixedDto.Total);
        // Fremde Einträge sind nicht erreichbar.
        Assert.Equal(HttpStatusCode.NotFound, (await b.PutAsJsonAsync($"/api/challenges/{c.Id}/entries/{last.Id}", new EntryInput(1), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await b.DeleteAsync($"/api/challenges/{c.Id}/entries/{last.Id}")).StatusCode);

        var undone = await TestApp.Read<ChallengeDto>(await a.DeleteAsync($"/api/challenges/{c.Id}/entries/{last.Id}"));
        Assert.Equal(3, undone.Total);
        Assert.Equal(3, undone.MyLast!.Amount);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    [InlineData(10_001)]
    public async Task Amount_must_be_between_1_and_10000(int amount)
    {
        using var app = new TestApp();
        var c = await Create(await app.LoginAdminAsync(), Input());
        var (a, _) = await app.ActiveMemberAsync("a@test.example");
        Assert.Equal(HttpStatusCode.BadRequest, (await Add(a, c.Id, amount)).StatusCode);
    }

    [Fact]
    public async Task Upcoming_and_ended_challenges_take_no_entries()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var now = DateTimeOffset.UtcNow;
        var later = await Create(admin, Input("Später", starts: now.AddDays(2), ends: now.AddDays(9)));
        var over = await Create(admin, Input("Vorbei", starts: now.AddDays(-9), ends: now.AddDays(-2)));
        var (a, _) = await app.ActiveMemberAsync("a@test.example");

        Assert.Equal("upcoming", later.State);
        Assert.Equal("ended", over.State);
        Assert.Equal(HttpStatusCode.Conflict, (await Add(a, later.Id, 1)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await Add(a, over.Id, 1)).StatusCode);
    }

    [Fact]
    public async Task Reaching_the_goal_is_marked_once_and_sends_one_mabruk()
    {
        using var app = new TestApp();
        await app.Anonymous().PostAsJsonAsync("/api/devices", new DeviceInput("ExponentPushToken[gast]"));
        var admin = await app.LoginAdminAsync();
        var c = await Create(admin, Input(goal: 10, notifyOnGoal: true));
        var (a, _) = await app.ActiveMemberAsync("a@test.example");

        var below = await TestApp.Read<ChallengeDto>(await Add(a, c.Id, 6));
        Assert.Null(below.GoalReachedAt);
        var reached = await TestApp.Read<ChallengeDto>(await Add(a, c.Id, 6));
        Assert.NotNull(reached.GoalReachedAt);
        await Add(a, c.Id, 6);

        var sent = Assert.Single(app.Push.Sent);
        Assert.Equal("Mabruk! Ziel erreicht", sent.Title);
        Assert.Equal(new PushLink(c.Id, "challenge", null), sent.Link);
    }

    [Fact]
    public async Task Publishing_a_draft_sets_the_date_and_notifies()
    {
        using var app = new TestApp();
        await app.Anonymous().PostAsJsonAsync("/api/devices", new DeviceInput("ExponentPushToken[gast]"));
        var admin = await app.LoginAdminAsync();
        var draft = await Create(admin, Input(draft: true, notify: true));
        Assert.Empty(app.Push.Sent);
        Assert.Equal(HttpStatusCode.NotFound, (await app.Anonymous().GetAsync($"/api/challenges/{draft.Id}")).StatusCode);

        var res = await admin.PutAsJsonAsync($"/api/admin/challenges/{draft.Id}", Input(version: draft.Version, notify: true), TestApp.Json);
        var published = await TestApp.Read<ChallengeDto>(res);
        Assert.False(published.Draft);
        Assert.True(published.PublishedAt > draft.PublishedAt);
        Assert.Equal("Neue Gemeinde-Challenge", Assert.Single(app.Push.Sent).Title);

        // Alte Version: Konflikt.
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/challenges/{draft.Id}", Input(version: draft.Version), TestApp.Json)).StatusCode);
        // Zurück zum Entwurf geht nicht.
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/challenges/{draft.Id}", Input(version: published.Version, draft: true), TestApp.Json)).StatusCode);
    }

    [Fact]
    public async Task Invalid_input_is_rejected_and_members_cannot_create()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var now = DateTimeOffset.UtcNow;
        foreach (var bad in new[]
                 {
                     Input(title: " "), Input(goal: 0), Input(goal: 10_000_001), Input(starts: now, ends: now.AddMinutes(-1)),
                     Input(starts: now, ends: now.AddDays(400)), Input() with { Unit = "" },
                 })
            Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/challenges", bad, TestApp.Json)).StatusCode);

        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(HttpStatusCode.Forbidden, (await member.PostAsJsonAsync("/api/admin/challenges", Input(), TestApp.Json)).StatusCode);
    }

    [Fact]
    public void Numbers_in_messages_use_german_grouping()
    {
        Assert.Equal("10.000", ChallengeEndpoints.Grouped(10_000));
        Assert.Equal("999", ChallengeEndpoints.Grouped(999));
        Assert.Equal("1.234.567", ChallengeEndpoints.Grouped(1_234_567));
    }
}
