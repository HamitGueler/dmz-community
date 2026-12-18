using System.Net;
using System.Net.Http.Json;
using DMZ.Community.Api.Domain;
using DMZ.Community.Api.Endpoints;

namespace DMZ.Community.Api.Tests;

/// <summary>Umfragen (README, Abschnitt 18) und Entwürfe von Beiträgen, Umfragen und Spendenaktionen (Abschnitt 6).</summary>
public class PollAndDraftTests
{
    static PollInput Poll(string q, Visibility v = Visibility.Public, bool multi = false, bool showResults = true, params string[] options) =>
        new(q, null, v, multi, showResults, null, false, (options.Length > 0 ? options : ["Freitag", "Samstag"]).Select(o => new PollOptionInput(null, o)).ToList(), null);

    static async Task<PollDto> Create(HttpClient admin, PollInput input)
    {
        var res = await admin.PostAsJsonAsync("/api/admin/polls", input, TestApp.Json);
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        return await TestApp.Read<PollDto>(res);
    }

    static Task<HttpResponseMessage> Vote(HttpClient c, Guid poll, params Guid[] options) =>
        c.PutAsJsonAsync($"/api/polls/{poll}/vote", new VoteInput([.. options]), TestApp.Json);

    [Fact]
    public async Task Members_only_poll_is_hidden_from_guests_and_pending_accounts()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        await Create(admin, Poll("Öffentlich"));
        await Create(admin, Poll("Intern", Visibility.Members));
        var (pending, _) = await app.RegisterAsync("neu@test.example");
        var (member, _) = await app.ActiveMemberAsync("m@test.example");

        static async Task<string[]> Questions(HttpClient c) => (await TestApp.Read<List<PollDto>>(await c.GetAsync("/api/polls"))).Select(p => p.Question).Order().ToArray();
        Assert.Equal(["Öffentlich"], await Questions(app.Anonymous()));
        Assert.Equal(["Öffentlich"], await Questions(pending));
        Assert.Equal(["Intern", "Öffentlich"], await Questions(member));
    }

    [Fact]
    public async Task Only_active_members_can_vote_and_results_follow_the_poll_setting()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var poll = await Create(admin, Poll("Wann passt der Ausflug?"));
        var (pending, _) = await app.RegisterAsync("neu@test.example");
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        var friday = poll.Options[0].Id;

        Assert.Equal(HttpStatusCode.Forbidden, (await Vote(app.Anonymous(), poll.Id, friday)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Vote(pending, poll.Id, friday)).StatusCode);

        // Vor der eigenen Stimme kein Ergebnis, danach schon.
        var before = await TestApp.Read<PollDto>(await member.GetAsync($"/api/polls/{poll.Id}"));
        Assert.True(before.CanVote);
        Assert.Null(before.Voters);
        Assert.All(before.Options, o => Assert.Null(o.Votes));
        var after = await TestApp.Read<PollDto>(await Vote(member, poll.Id, friday));
        Assert.Equal([friday], after.MyVotes);
        Assert.Equal(1, after.Voters);
        Assert.Equal(1, after.Options[0].Votes);

        // Stimme ändern ersetzt, nicht addiert.
        var changed = await TestApp.Read<PollDto>(await Vote(member, poll.Id, poll.Options[1].Id));
        Assert.Equal([0, 1], changed.Options.Select(o => o.Votes ?? -1));
        var admins = await TestApp.Read<List<PollDto>>(await admin.GetAsync("/api/admin/polls"));
        Assert.Equal(1, admins.Single().Voters);
    }

    [Fact]
    public async Task Hidden_results_are_only_for_the_administration()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var poll = await Create(admin, Poll("Themenwunsch", showResults: false, options: ["Fiqh", "Sira", "Tafsir"]));
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        var voted = await TestApp.Read<PollDto>(await Vote(member, poll.Id, poll.Options[2].Id));
        Assert.Null(voted.Voters);
        Assert.Equal([poll.Options[2].Id], voted.MyVotes);
        var admins = (await TestApp.Read<List<PollDto>>(await admin.GetAsync("/api/admin/polls"))).Single();
        Assert.Equal([0, 0, 1], admins.Options.Select(o => o.Votes ?? -1));
    }

    [Fact]
    public async Task Single_choice_rejects_two_answers_and_closed_polls_reject_votes()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var poll = await Create(admin, Poll("Eine Antwort"));
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(HttpStatusCode.BadRequest, (await Vote(member, poll.Id, poll.Options[0].Id, poll.Options[1].Id)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Vote(member, poll.Id, Guid.NewGuid())).StatusCode);

        var close = Poll("Eine Antwort") with { Closed = true, Version = poll.Version, Options = poll.Options.Select(o => new PollOptionInput(o.Id, o.Text)).ToList() };
        (await admin.PutAsJsonAsync($"/api/admin/polls/{poll.Id}", close, TestApp.Json)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await Vote(member, poll.Id, poll.Options[0].Id)).StatusCode);
        var past = await Create(admin, Poll("Abgelaufen") with { ClosesAt = DateTimeOffset.UtcNow.AddMinutes(-1) });
        Assert.Equal(HttpStatusCode.Conflict, (await Vote(member, past.Id, past.Options[0].Id)).StatusCode);
    }

    [Fact]
    public async Task Multiple_choice_counts_voters_once_and_removed_answers_lose_their_votes()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var poll = await Create(admin, Poll("Welche Tage passen?", multi: true, options: ["Fr", "Sa", "So"]));
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        var r = await TestApp.Read<PollDto>(await Vote(member, poll.Id, poll.Options[0].Id, poll.Options[1].Id));
        Assert.Equal(1, r.Voters);
        Assert.Equal([1, 1, 0], r.Options.Select(o => o.Votes ?? -1));

        // „Sa“ streichen, „Mo“ neu: die Stimme für Fr bleibt, die für Sa verschwindet.
        var edit = Poll("Welche Tage passen?", multi: true) with
        {
            Version = poll.Version,
            Options = [new(poll.Options[0].Id, "Fr"), new(poll.Options[2].Id, "So"), new(null, "Mo")],
        };
        var res = await admin.PutAsJsonAsync($"/api/admin/polls/{poll.Id}", edit, TestApp.Json);
        res.EnsureSuccessStatusCode();
        var updated = await TestApp.Read<PollDto>(res);
        Assert.Equal(["Fr", "So", "Mo"], updated.Options.Select(o => o.Text));
        Assert.Equal([1, 0, 0], updated.Options.Select(o => o.Votes ?? -1));

        // Alte Version: 409.
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/polls/{poll.Id}", edit, TestApp.Json)).StatusCode);
    }

    [Fact]
    public async Task Poll_validation_and_editor_rights()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/polls", Poll("Nur eine", options: ["A"]), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/polls", Poll("Doppelt", options: ["A", "a"]), TestApp.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/admin/polls", Poll(" "), TestApp.Json)).StatusCode);
        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Equal(HttpStatusCode.Forbidden, (await member.PostAsJsonAsync("/api/admin/polls", Poll("Von Mitglied"), TestApp.Json)).StatusCode);
    }

    // ---------- Entwürfe ----------

    static PostInput Post(string title, bool draft, bool notify = false, int? version = null) =>
        new(PostKind.News, title, "Text", Visibility.Public, null, null, null, null, version, notify, null, draft);

    [Fact]
    public async Task Draft_is_only_in_the_admin_list_and_sends_no_message_until_published()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        (await app.Anonymous().PostAsJsonAsync("/api/devices", new DeviceInput("ExponentPushToken[test-geraet]"), TestApp.Json)).EnsureSuccessStatusCode();
        var res = await admin.PostAsJsonAsync("/api/admin/posts", Post("Entwurf", draft: true, notify: true), TestApp.Json);
        var draft = await TestApp.Read<PostDto>(res);
        Assert.True(draft.Draft);
        Assert.Empty(app.Push.Sent);

        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Empty(await TestApp.Read<List<PostDto>>(await member.GetAsync("/api/posts")));
        Assert.Equal(HttpStatusCode.NotFound, (await member.GetAsync($"/api/posts/{draft.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await member.PostAsync($"/api/posts/{draft.Id}/reaction", null)).StatusCode);
        Assert.Single(await TestApp.Read<List<PostDto>>(await admin.GetAsync("/api/admin/posts")));

        // Weiter als Entwurf bearbeiten: keine Nachricht.
        var edited = await TestApp.Read<PostDto>(await admin.PutAsJsonAsync($"/api/admin/posts/{draft.Id}", Post("Entwurf 2", true, true, draft.Version), TestApp.Json));
        Assert.Empty(app.Push.Sent);

        // Veröffentlichen: neues Datum, Nachricht, im Feed.
        await Task.Delay(20);
        var published = await TestApp.Read<PostDto>(await admin.PutAsJsonAsync($"/api/admin/posts/{draft.Id}", Post("Fertig", false, true, edited.Version), TestApp.Json));
        Assert.False(published.Draft);
        Assert.True(published.PublishedAt > draft.PublishedAt);
        Assert.Single(app.Push.Sent);
        Assert.Equal(["Fertig"], (await TestApp.Read<List<PostDto>>(await app.Anonymous().GetAsync("/api/posts"))).Select(p => p.Title));

        // Ein veröffentlichter Beitrag schickt beim Speichern keine neue Nachricht.
        (await admin.PutAsJsonAsync($"/api/admin/posts/{draft.Id}", Post("Fertig!", false, true, published.Version), TestApp.Json)).EnsureSuccessStatusCode();
        Assert.Single(app.Push.Sent);
    }

    [Fact]
    public async Task Draft_event_is_not_in_the_calendar()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var day = DateTimeOffset.UtcNow.AddDays(3);
        var input = new PostInput(PostKind.Event, "Planung", "", Visibility.Public, day, null, "Saal", null, null, false, null, Draft: true);
        (await admin.PostAsJsonAsync("/api/admin/posts", input, TestApp.Json)).EnsureSuccessStatusCode();
        var from = Uri.EscapeDataString(DateTimeOffset.UtcNow.ToString("O"));
        var to = Uri.EscapeDataString(DateTimeOffset.UtcNow.AddDays(10).ToString("O"));
        Assert.Empty(await TestApp.Read<List<PostDto>>(await app.Anonymous().GetAsync($"/api/events?from={from}&to={to}")));
    }
    [Fact]
    public async Task Draft_poll_is_hidden_cannot_be_voted_and_notifies_only_when_published()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        (await app.Anonymous().PostAsJsonAsync("/api/devices", new DeviceInput("ExponentPushToken[test-geraet]"), TestApp.Json)).EnsureSuccessStatusCode();
        var draft = await Create(admin, Poll("Themenwunsch") with { Draft = true, Notify = true });
        Assert.True(draft.Draft);
        Assert.False(draft.CanVote);
        Assert.Empty(app.Push.Sent);

        var (member, _) = await app.ActiveMemberAsync("m@test.example");
        Assert.Empty(await TestApp.Read<List<PollDto>>(await member.GetAsync("/api/polls")));
        Assert.Equal(HttpStatusCode.NotFound, (await member.GetAsync($"/api/polls/{draft.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Vote(member, draft.Id, draft.Options[0].Id)).StatusCode);
        Assert.Single(await TestApp.Read<List<PollDto>>(await admin.GetAsync("/api/admin/polls")));

        await Task.Delay(20);
        var keep = draft.Options.Select(o => new PollOptionInput(o.Id, o.Text)).ToList();
        var published = await TestApp.Read<PollDto>(await admin.PutAsJsonAsync($"/api/admin/polls/{draft.Id}",
            Poll("Themenwunsch") with { Options = keep, Version = draft.Version, Notify = true }, TestApp.Json));
        Assert.False(published.Draft);
        Assert.True(published.PublishedAt > draft.PublishedAt);
        Assert.Single(app.Push.Sent);
        Assert.Equal(HttpStatusCode.OK, (await Vote(member, draft.Id, draft.Options[0].Id)).StatusCode);

        // Zurück zum Entwurf geht nicht, weil schon abgestimmt werden konnte.
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/polls/{draft.Id}",
            Poll("Themenwunsch") with { Options = keep, Version = published.Version, Draft = true }, TestApp.Json)).StatusCode);
    }

    [Fact]
    public async Task Draft_campaign_is_hidden_until_published()
    {
        using var app = new TestApp();
        var admin = await app.LoginAdminAsync();
        var res = await admin.PostAsJsonAsync("/api/admin/campaigns", new CampaignInput("Küche", "Text", 2_000_000, null, true, null, Draft: true), TestApp.Json);
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        var draft = await TestApp.Read<CampaignDto>(res);
        Assert.True(draft.Draft);

        Assert.Empty(await TestApp.Read<List<CampaignDto>>(await app.Anonymous().GetAsync("/api/campaigns")));
        Assert.Equal(HttpStatusCode.NotFound, (await app.Anonymous().GetAsync($"/api/campaigns/{draft.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync($"/api/admin/campaigns/{draft.Id}/republish", new RepublishInput(false), TestApp.Json)).StatusCode);
        Assert.True((await TestApp.Read<List<CampaignDto>>(await admin.GetAsync("/api/admin/campaigns"))).Single().Draft);

        await Task.Delay(20);
        var published = await TestApp.Read<CampaignDto>(await admin.PutAsJsonAsync($"/api/admin/campaigns/{draft.Id}",
            new CampaignInput("Küche", "Text", 2_000_000, null, true, draft.Version), TestApp.Json));
        Assert.False(published.Draft);
        Assert.True(published.PublishedAt > draft.PublishedAt);
        Assert.Equal(["Küche"], (await TestApp.Read<List<CampaignDto>>(await app.Anonymous().GetAsync("/api/campaigns"))).Select(c => c.Title));
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/campaigns/{draft.Id}",
            new CampaignInput("Küche", "Text", 2_000_000, null, true, published.Version, Draft: true), TestApp.Json)).StatusCode);
    }
}
