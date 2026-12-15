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

  it('Reaktionen nur für aktive Mitglieder und umschaltbar', async () => {
    const { api, login } = app();
    await expect(api.toggleReaction('p1')).rejects.toMatchObject({ status: 401 });
    await login('neu@demo.test');
    await expect(api.toggleReaction('p1')).rejects.toMatchObject({ status: 403 });
    await login('mitglied@demo.test');
    const before = (await api.posts()).find((p) => p.id === 'p1')!.reactionCount;
    expect(await api.toggleReaction('p1')).toEqual({ reacted: true, count: before + 1 });
    expect(await api.toggleReaction('p1')).toEqual({ reacted: false, count: before });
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
