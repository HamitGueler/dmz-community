import { ApiError } from '../data/api';
import { createDemoApi } from '../data/demoApi';

function app() {
  let token: string | null = null;
  const api = createDemoApi(() => token, () => Date.parse('2026-12-14T12:00:00Z'));
  const login = async (email: string) => { token = (await api.login(email, 'demo1234')).token; };
  return { api, login, logout: () => { token = null; } };
}

describe('Demo-Modus hält dieselben Regeln wie das Backend', () => {
  it('Gäste und Wartende sehen nur Öffentliches, aktive Mitglieder alles', async () => {
    const { api, login, logout } = app();
    const publicTitles = (await api.posts()).map((p) => p.visibility);
    expect(publicTitles.every((v) => v === 'public')).toBe(true);
    await login('neu@demo.test');
    expect((await api.posts()).every((p) => p.visibility === 'public')).toBe(true);
    await login('mitglied@demo.test');
    expect((await api.posts()).some((p) => p.visibility === 'members')).toBe(true);
    logout();
    expect((await api.posts()).every((p) => p.visibility === 'public')).toBe(true);
  });

  it('Reaktionen gehen ohne Anmeldung bei öffentlichen Beiträgen, bei Mitglieder-Beiträgen nur für aktive Mitglieder', async () => {
    const { api, login } = app();
    const before = (await api.posts()).find((p) => p.id === 'p1')!.reactionCount;
    expect(await api.toggleReaction('p1')).toEqual({ reacted: true, count: before + 1 });   // Gast
    expect(await api.toggleReaction('p1')).toEqual({ reacted: false, count: before });      // umschaltbar
    await expect(api.toggleReaction('p3')).rejects.toMatchObject({ status: 404 });          // p3 nur Mitglieder: Gast
    await login('neu@demo.test');
    await expect(api.toggleReaction('p3')).rejects.toMatchObject({ status: 404 });          // wartend
    await login('mitglied@demo.test');
    expect((await api.toggleReaction('p3')).reacted).toBe(true);
  });

  it('Spendenstand wird in der Aktion gepflegt; Einzelspenden kommen hinzu', async () => {
    const { api, login } = app();
    await login('admin@demo.test');
    const k = (await api.admin.campaigns()).find((c) => c.id === 'c1')!;
    expect(k.raisedCents).toBe(1_245_000);
    expect(k.donorCount).toBe(37);
    const input = { title: k.title, description: k.description, goalCents: k.goalCents, endsAt: k.endsAt, active: k.active, version: k.version };
    await expect(api.admin.updateCampaign('c1', { ...input, raisedCents: -1 })).rejects.toMatchObject({ status: 400 });
    const u = await api.admin.updateCampaign('c1', { ...input, raisedCents: 1_300_000, donorCount: 40 });
    expect(u).toMatchObject({ raisedCents: 1_300_000, donorCount: 40 });
    const kept = await api.admin.updateCampaign('c1', { ...input, version: u.version });
    expect(kept).toMatchObject({ raisedCents: 1_300_000, donorCount: 40, raisedUpdatedAt: u.raisedUpdatedAt });
    await api.admin.updateCampaign('c1', { ...input, version: kept.version, raisedCents: 1_245_000, donorCount: 37 });
    await expect(api.admin.addDonation({ campaignId: 'c1', amountCents: 0, donatedAt: null, note: null })).rejects.toMatchObject({ status: 400 });
    const d = await api.admin.addDonation({ campaignId: 'c1', amountCents: 2_550, donatedAt: null, note: null });
    expect((await api.campaigns()).find((c) => c.id === 'c1')).toMatchObject({ raisedCents: 1_247_550, donorCount: 38 });
    await api.admin.deleteDonation(d.id);
    expect((await api.campaigns()).find((c) => c.id === 'c1')!.raisedCents).toBe(1_245_000);
  });

  it('Verwaltung nur für Admins; Freischaltung wirkt sofort', async () => {
    const { api, login } = app();
    await expect(api.admin.summary()).rejects.toBeInstanceOf(ApiError);
    await login('mitglied@demo.test');
    await expect(api.admin.posts()).rejects.toMatchObject({ status: 403 });
    await login('admin@demo.test');
    expect((await api.admin.summary()).pending).toBe(1);
    await api.admin.setStatus('u-new', 'active');
    expect((await api.admin.summary()).pending).toBe(0);
    await login('neu@demo.test');
    expect((await api.posts()).some((p) => p.visibility === 'members')).toBe(true);
  });

  it('erkennt Konflikte über die Version', async () => {
    const { api, login } = app();
    await login('admin@demo.test');
    const post = { ...(await api.admin.posts())[0] };
    const input = { kind: post.kind, title: 'Neu', body: '', visibility: post.visibility, startsAt: post.startsAt, endsAt: post.endsAt, place: null, category: null, notify: false };
    await api.admin.updatePost(post.id, { ...input, version: post.version });
    await expect(api.admin.updatePost(post.id, { ...input, version: post.version })).rejects.toMatchObject({ status: 409 });
  });

  it('Registrierung startet als wartend, doppelte E-Mail wird abgelehnt', async () => {
    const { api } = app();
    const s = await api.register('x@demo.test', 'Xaver', 'passwort1');
    expect(s.profile.status).toBe('pending');
    await expect(api.register('X@demo.test', 'Y', 'passwort1')).rejects.toMatchObject({ status: 409 });
  });

  it('Kalender liefert Termine eines Zeitraums nach Sichtbarkeit', async () => {
    const { api, login } = app();
    const range = ['2026-12-01T00:00:00Z', '2027-01-31T00:00:00Z'] as const;
    const guest = await api.events(...range);
    await login('mitglied@demo.test');
    const member = await api.events(...range);
    expect(member.length).toBeGreaterThan(guest.length);
    expect(guest.every((e) => e.visibility === 'public')).toBe(true);
  });
});

describe('Demo-Modus: Entwürfe und Umfragen wie im Backend', () => {
  const input = (title: string, draft: boolean, version: number | null = null) =>
    ({ kind: 'news' as const, title, body: '', visibility: 'public' as const, startsAt: null, endsAt: null, place: null, category: null, version, notify: false, draft });

  it('ein Entwurf ist nur in der Verwaltung sichtbar, bis er veröffentlicht wird', async () => {
    const { api, login, logout } = app();
    await login('admin@demo.test');
    const draft = await api.admin.createPost(input('Mein Entwurf', true));
    expect((await api.admin.posts()).some((p) => p.id === draft.id && p.draft)).toBe(true);
    expect((await api.posts()).some((p) => p.id === draft.id)).toBe(false);
    await expect(api.post(draft.id)).rejects.toMatchObject({ status: 404 });
    await expect(api.admin.republishPost(draft.id, false)).rejects.toMatchObject({ status: 409 });
    const published = await api.admin.updatePost(draft.id, input('Fertig', false, draft.version));
    expect(published.draft).toBe(false);
    logout();
    expect((await api.posts())[0].title).toBe('Fertig'); // neues Datum: ganz oben
  });

  it('Umfrage und Spendenaktion als Entwurf: unsichtbar, keine Stimme, Veröffentlichen geht nur in eine Richtung', async () => {
    const { api, login } = app();
    await login('admin@demo.test');
    const poll = await api.admin.createPoll({ question: 'Entwurf?', description: null, visibility: 'public', multipleChoice: false, showResults: true,
      closesAt: null, closed: false, options: [{ id: null, text: 'Ja' }, { id: null, text: 'Nein' }], version: null, notify: false, draft: true });
    expect(poll.draft).toBe(true);
    expect(poll.canVote).toBe(false);
    const camp = await api.admin.createCampaign({ title: 'Neue Küche', description: null, goalCents: 100_000, endsAt: null, active: true, version: null, draft: true });
    expect(camp.draft).toBe(true);

    await login('mitglied@demo.test');
    expect((await api.polls()).some((p) => p.id === poll.id)).toBe(false);
    await expect(api.vote(poll.id, [poll.options[0].id])).rejects.toMatchObject({ status: 404 });
    expect((await api.campaigns()).some((c) => c.id === camp.id)).toBe(false);
    await expect(api.campaign(camp.id)).rejects.toMatchObject({ status: 404 });

    await login('admin@demo.test');
    await expect(api.admin.republishCampaign(camp.id, false)).rejects.toMatchObject({ status: 409 });
    const opts = poll.options.map((o) => ({ id: o.id, text: o.text }));
    const pub = await api.admin.updatePoll(poll.id, { question: 'Entwurf?', description: null, visibility: 'public', multipleChoice: false, showResults: true,
      closesAt: null, closed: false, options: opts, version: poll.version, notify: false, draft: false });
    expect(pub.draft).toBe(false);
    await expect(api.admin.updatePoll(poll.id, { question: 'Entwurf?', description: null, visibility: 'public', multipleChoice: false, showResults: true,
      closesAt: null, closed: false, options: opts, version: pub.version, notify: false, draft: true })).rejects.toMatchObject({ status: 409 });
    const live = await api.admin.updateCampaign(camp.id, { title: 'Neue Küche', description: null, goalCents: 100_000, endsAt: null, active: true, version: camp.version, draft: false });
    expect(live.draft).toBe(false);
    expect((await api.campaigns()).some((c) => c.id === camp.id)).toBe(true);
  });

  it('Umfragen: Mitglieder-Umfrage nur für aktive Mitglieder, Abstimmen nur angemeldet und aktiv', async () => {
    const { api, login, logout } = app();
    expect((await api.polls()).map((p) => p.id)).toEqual(['poll2']);
    await expect(api.vote('poll2', ['po5'])).rejects.toMatchObject({ status: 403 });
    await login('neu@demo.test');
    await expect(api.vote('poll2', ['po5'])).rejects.toMatchObject({ status: 403 });
    await login('mitglied@demo.test');
    expect((await api.polls()).map((p) => p.id)).toEqual(['poll1', 'poll2']);
    const before = await api.poll('poll2');
    expect(before.voters).toBeNull();
    const after = await api.vote('poll2', ['po6']);
    expect(after.myVotes).toEqual(['po6']);
    expect(after.voters).toBe(13);
    await expect(api.vote('poll2', ['po5', 'po6'])).rejects.toMatchObject({ status: 400 });
    expect((await api.vote('poll2', [])).myVotes).toEqual([]);
    logout();
  });

  it('Verwaltung: Umfrage anlegen, Antwort entfernen löscht ihre Stimmen, beenden sperrt das Abstimmen', async () => {
    const { api, login } = app();
    await login('admin@demo.test');
    const poll = await api.admin.createPoll({ question: 'Ausflug?', description: null, visibility: 'public', multipleChoice: false, showResults: true, closesAt: null, closed: false, version: null, notify: false, options: [{ id: null, text: 'Ja' }, { id: null, text: 'Nein' }] });
    expect(poll.voters).toBe(0);
    await login('mitglied@demo.test');
    await api.vote(poll.id, [poll.options[1].id]);
    await login('admin@demo.test');
    const edited = await api.admin.updatePoll(poll.id, { question: 'Ausflug?', description: null, visibility: 'public', multipleChoice: false, showResults: true, closesAt: null, closed: true, version: poll.version, notify: false, options: [{ id: poll.options[0].id, text: 'Ja' }, { id: null, text: 'Vielleicht' }] });
    expect(edited.voters).toBe(0);
    expect(edited.closed).toBe(true);
    await login('mitglied@demo.test');
    await expect(api.vote(poll.id, [edited.options[0].id])).rejects.toMatchObject({ status: 409 });
    await login('admin@demo.test');
    await expect(api.admin.updatePoll(poll.id, { ...edited, description: null, closed: true, notify: false, version: poll.version, options: edited.options })).rejects.toMatchObject({ status: 409 });
  });
});
