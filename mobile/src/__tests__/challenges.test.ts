import { ApiError } from '../data/api';
import { createDemoApi } from '../data/demoApi';
import {
  challengeFeedAt, challengeInputError, challengePercent, challengePushId, challengeState, challengeView, challengeWhenText, entryError, formatCount,
  parseCount, progressText, quickAmounts, StoredChallenge, StoredEntry,
} from '../domain/challenges';
import { setLang } from '../i18n/lang';

const now = Date.parse('2026-12-17T12:00:00Z');
const day = 86_400_000;
const base: StoredChallenge = {
  id: 'c', title: '1000 Seiten', description: null, unit: 'Seiten', goal: 1000, startsAt: new Date(now - 2 * day).toISOString(), endsAt: new Date(now + 19 * day).toISOString(),
  visibility: 'public', counter: false, notifyOnGoal: true, goalReachedAt: null, draft: false, publishedAt: new Date(now - 2 * day).toISOString(), version: 1,
};
const entries: StoredEntry[] = [
  { id: 'e1', challengeId: 'c', userId: 'u1', amount: 5, at: '2026-12-17T10:00:00Z' },
  { id: 'e2', challengeId: 'c', userId: 'u1', amount: 5, at: '2026-12-17T11:00:00Z' },
  { id: 'e3', challengeId: 'c', userId: 'u2', amount: 20, at: '2026-12-17T09:00:00Z' },
  { id: 'e4', challengeId: 'x', userId: 'u1', amount: 99, at: '2026-12-17T09:00:00Z' },
];

afterEach(() => setLang('de'));

describe('Gemeinde-Challenge: Regeln wie im Backend', () => {
  it('alle sehen den Gesamtstand, nur man selbst die eigene Summe und den letzten Eintrag', () => {
    const own = challengeView(base, entries, { id: 'u1', active: true }, now);
    expect(own.total).toBe(30);
    expect(own.participants).toBe(2);
    expect(own.mine).toBe(10);
    expect(own.myLast?.id).toBe('e2');
    expect(own.canContribute).toBe(true);
    const guest = challengeView(base, entries, { id: null, active: false }, now);
    expect(guest.total).toBe(30);
    expect(guest.mine).toBe(0);
    expect(guest.myLast).toBeNull();
    expect(guest.canContribute).toBe(false);
  });

  it('Zustand: kommend, laufend, beendet; nur laufend nimmt Einträge an', () => {
    expect(challengeState({ startsAt: new Date(now + day).toISOString(), endsAt: new Date(now + 2 * day).toISOString() }, now)).toBe('upcoming');
    expect(challengeState(base, now)).toBe('running');
    expect(challengeState({ startsAt: base.startsAt, endsAt: new Date(now).toISOString() }, now)).toBe('ended');
    expect(challengeView({ ...base, endsAt: new Date(now - 1).toISOString() }, entries, { id: 'u1', active: true }, now).canContribute).toBe(false);
    expect(challengeView({ ...base, draft: true }, entries, { id: 'u1', active: true }, now).canContribute).toBe(false);
  });

  it('Prozent: abgerundet, 100 erst beim Ziel, nie mehr', () => {
    expect(challengePercent(0, 1000)).toBe(0);
    expect(challengePercent(624, 1000)).toBe(62);
    expect(challengePercent(999, 1000)).toBe(99);
    expect(challengePercent(1000, 1000)).toBe(100);
    expect(challengePercent(1500, 1000)).toBe(100);
    expect(challengePercent(5, 0)).toBe(0);
  });

  it('Zahlen mit Tausenderpunkt lesen und schreiben', () => {
    expect(formatCount(10000)).toBe('10.000');
    expect(formatCount(999)).toBe('999');
    expect(parseCount('1.000')).toBe(1000);
    expect(parseCount(' 25 ')).toBe(25);
    expect(parseCount('1,5')).toBeNull();
    expect(parseCount('10.00')).toBeNull();
    expect(parseCount('')).toBeNull();
  });

  it('Einträge nur von 1 bis 10.000', () => {
    expect(entryError(1)).toBeNull();
    expect(entryError(10000)).toBeNull();
    expect(entryError(0)).not.toBeNull();
    expect(entryError(10001)).not.toBeNull();
    expect(entryError(null)).not.toBeNull();
  });

  it('Formular prüft wie das Backend', () => {
    const ok = { title: 'T', description: null, unit: 'Seiten', goal: 1000, startsAt: null, endsAt: new Date(now + 21 * day).toISOString() };
    expect(challengeInputError(ok, now)).toBeNull();
    expect(challengeInputError({ ...ok, title: ' ' }, now)).toMatch(/Titel/);
    expect(challengeInputError({ ...ok, unit: '' }, now)).toMatch(/Einheit/);
    expect(challengeInputError({ ...ok, goal: 0 }, now)).toMatch(/Ziel/);
    expect(challengeInputError({ ...ok, goal: 1.5 }, now)).toMatch(/Ziel/);
    expect(challengeInputError({ ...ok, endsAt: new Date(now - day).toISOString() }, now)).toMatch(/Ende/);
    expect(challengeInputError({ ...ok, endsAt: new Date(now + 400 * day).toISOString() }, now)).toMatch(/Jahr/);
  });

  it('Sätze werden ganz übersetzt, die Einheit nur, wenn es sie im Katalog gibt', () => {
    expect(progressText({ total: 6240, goal: 10000, unit: 'Seiten' })).toBe('6.240 von 10.000 Seiten');
    setLang('tr');
    expect(progressText({ total: 6240, goal: 10000, unit: 'Seiten' })).toBe('6.240 / 10.000 sayfa');
    expect(progressText({ total: 1, goal: 2, unit: 'Bittgebete am Abend' })).toContain('Bittgebete am Abend');
  });

  it('Restzeit in Tagen, am letzten Tag in Stunden', () => {
    const fmt = (iso: string) => iso.slice(0, 10);
    expect(challengeWhenText({ state: 'running', startsAt: base.startsAt, endsAt: new Date(now + 12 * day).toISOString() }, now, fmt)).toBe('noch 12 Tage');
    expect(challengeWhenText({ state: 'running', startsAt: base.startsAt, endsAt: new Date(now + 5 * 3_600_000).toISOString() }, now, fmt)).toBe('noch 5 Std');
    expect(challengeWhenText({ state: 'upcoming', startsAt: '2026-12-20T00:00:00Z', endsAt: base.endsAt }, now, fmt)).toBe('beginnt am 2026-12-20');
  });

  it('laufende Challenges stehen auf Start oben, Schnellwahl passt zum Ziel, Push-Ziel erkannt', () => {
    const iso = new Date(now).toISOString();
    expect(challengeFeedAt({ state: 'running', publishedAt: '2026-01-01T00:00:00Z' }, iso)).toBe(iso);
    expect(challengeFeedAt({ state: 'ended', publishedAt: '2026-01-01T00:00:00Z' }, iso)).toBe('2026-01-01T00:00:00Z');
    expect(quickAmounts(10000)).toContain(33);
    expect(quickAmounts(1000)).toEqual([1, 5, 10, 20]);
    expect(challengePushId({ postId: 'abc', kind: 'challenge' })).toBe('abc');
    expect(challengePushId({ postId: 'abc', kind: 'family' })).toBeNull();
    expect(challengePushId(null)).toBeNull();
  });
});

describe('Gemeinde-Challenge im Demo-Modus', () => {
  function app() {
    let token: string | null = null;
    const api = createDemoApi(() => token, () => now);
    const login = async (email: string) => { token = (await api.login(email, 'demo1234')).token; };
    return { api, login };
  }

  it('Gäste sehen nur öffentliche Challenges und dürfen nicht eintragen', async () => {
    const { api } = app();
    const list = await api.challenges();
    expect(list.every((c) => c.visibility === 'public')).toBe(true);
    await expect(api.addEntry(list[0].id, 5)).rejects.toMatchObject({ status: 403 });
  });

  it('Mitglied trägt mehrmals ein, ändert und nimmt zurück', async () => {
    const { api, login } = app();
    await login('mitglied@demo.test');
    const c = (await api.challenges()).find((x) => x.unit === 'Seiten')!;
    const before = c.total;
    await api.addEntry(c.id, 5);
    const twice = await api.addEntry(c.id, 5);
    expect(twice.total).toBe(before + 10);
    expect(twice.mine).toBe(10);
    const fixed = await api.updateEntry(c.id, twice.myLast!.id, 2);
    expect(fixed.total).toBe(before + 7);
    const undone = await api.deleteEntry(c.id, fixed.myLast!.id);
    expect(undone.total).toBe(before + 5);
    await expect(api.addEntry(c.id, 0)).rejects.toBeInstanceOf(ApiError);
  });

  it('Ziel erreicht wird markiert; Verwaltung legt Entwurf an und veröffentlicht ihn', async () => {
    const { api, login } = app();
    await login('admin@demo.test');
    const draft = await api.admin.createChallenge({ title: 'Test', description: null, unit: 'Dhikr', goal: 10, startsAt: null, endsAt: new Date(now + 7 * day).toISOString(),
      visibility: 'public', counter: true, notifyOnGoal: true, version: null, notify: false, draft: true });
    expect((await api.challenges()).some((c) => c.id === draft.id)).toBe(false);
    const pub = await api.admin.updateChallenge(draft.id, { title: 'Test', description: null, unit: 'Dhikr', goal: 10, startsAt: null, endsAt: new Date(now + 7 * day).toISOString(),
      visibility: 'public', counter: true, notifyOnGoal: true, version: draft.version, notify: false, draft: false });
    expect(pub.draft).toBe(false);
    const reached = await api.addEntry(pub.id, 10);
    expect(reached.goalReachedAt).not.toBeNull();
    await expect(api.admin.updateChallenge(pub.id, { ...pub, version: draft.version, notify: false })).rejects.toMatchObject({ status: 409 });
  });
});
