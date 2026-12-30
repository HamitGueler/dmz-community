import { adminItems, filterAdminItems } from '../domain/adminList';
import { hijriMonthSpan } from '../domain/hijri';
import { prayerProgress } from '../domain/prayer';
import { CREATE_KINDS, kindLabel } from '../domain/rules';
import { FASTING_VERSE } from '../domain/specialDays';
import { cardTime } from '../domain/time';
import { Campaign, Challenge, Poll, Post, PrayerTime } from '../domain/types';
import { fitsRow, SHORT_VERSE_CHARS, verseKeysWithNeighbours, verseTranslationIds, wholeVerseTranslation } from '../domain/verseOfDay';
import { setLang } from '../i18n/lang';

afterEach(() => setLang('de'));

describe('Zeitangabe auf Karten (Wahlpunkt A)', () => {
  const now = Date.UTC(2026, 11, 14, 12, 0); // Montag, 13:00 Berlin
  it('zeigt heute relativ, gestern mit Uhrzeit, sonst Wochentag und Datum', () => {
    expect(cardTime('2026-12-14T11:59:40Z', 'auto', now)).toBe('gerade eben');
    expect(cardTime('2026-12-14T11:20:00Z', 'auto', now)).toBe('vor 40 Min');
    expect(cardTime('2026-12-14T08:00:00Z', 'auto', now)).toBe('vor 4 Std');
    expect(cardTime('2026-12-13T18:40:00Z', 'auto', now)).toBe('Gestern, 19:40');
    expect(cardTime('2026-12-10T10:00:00Z', 'auto', now)).toBe('Do, 10. Dez');
    expect(cardTime('2025-12-10T10:00:00Z', 'auto', now)).toBe('10.12.2025');
  });
  it('kennt die anderen Stile', () => {
    expect(cardTime('2026-12-14T10:00:00Z', 'off', now)).toBe('');
    expect(cardTime('2026-12-14T10:00:00Z', 'datetime', now)).toBe('Heute, 11:00');
    expect(cardTime('2026-12-13T18:40:00Z', 'relative', now)).toBe('gestern');
    expect(cardTime('2026-12-10T10:00:00Z', 'relative', now)).toBe('vor 4 Tagen');
    expect(cardTime('2026-12-14T11:50:00Z', 'relative', now)).toBe('vor 10 Min');
  });
  it('übersetzt den Monat', () => {
    setLang('tr');
    expect(cardTime('2026-12-10T10:00:00Z', 'auto', now)).not.toContain('Dez');
  });
});

describe('Balken bis zum nächsten Gebet', () => {
  const t = (id: string, at: string) => ({ id, name: id, at } as unknown as PrayerTime);
  const times = [t('fajr', '2026-12-14T05:00:00Z'), t('sunrise', '2026-12-14T07:00:00Z'), t('dhuhr', '2026-12-14T11:00:00Z'), t('asr', '2026-12-14T13:00:00Z')];
  it('rechnet vom letzten vergangenen Gebet, Sonnenaufgang zählt nicht', () => {
    expect(prayerProgress(times, times[2], Date.parse('2026-12-14T08:00:00Z'))).toBe(50);
    expect(prayerProgress(times, times[3], Date.parse('2026-12-14T12:00:00Z'))).toBe(50);
  });
  it('ist vor dem ersten Gebet leer', () => {
    expect(prayerProgress(times, times[0], Date.parse('2026-12-14T04:00:00Z'))).toBe(0);
  });
});

describe('Hidschri-Monate im Kalenderkopf', () => {
  it('nennt einen oder zwei Monate', () => {
    const s = hijriMonthSpan(2026, 12, 31);
    expect(s).toMatch(/1448/);
    expect(s).toContain(' – ');
  });
});

describe('Neu anlegen', () => {
  it('bietet alle Beitragsarten und dazu Spendenaktion, Umfrage und Challenge', () => {
    const ids = CREATE_KINDS.map((k) => k.id);
    for (const k of Object.keys(kindLabel)) expect(ids).toContain(k);
    expect(ids).toEqual(expect.arrayContaining(['campaign', 'poll', 'challenge']));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Vers auf der Erinnerungskarte', () => {
  it('nutzt für freiwilliges Fasten 2:183', () => {
    expect(FASTING_VERSE).toBe('2:183');
  });
  it('wählt passende Übersetzungen mit Ersatz', () => {
    expect(verseTranslationIds('ar', '27')).toEqual([]);
    expect(verseTranslationIds('de', '27')).toEqual(['27', '208']);
    expect(verseTranslationIds('de', '208')).toEqual(['208']);
    expect(verseTranslationIds('tr', '27')).toEqual(['77', '52']);
  });
  it('liest Nachbarverse mit, um zusammengefasste Übersetzungen zu erkennen', () => {
    expect(verseKeysWithNeighbours('2:183')).toEqual(['2:182', '2:183', '2:184']);
    expect(verseKeysWithNeighbours('1:1')).toEqual(['1:1', '1:2']);
    expect(verseKeysWithNeighbours('x')).toEqual([]);
    const merged = 'O ihr, die ihr glaubt, vorgeschrieben ist euch das Fasten ... (zusammengefasst)';
    expect(wholeVerseTranslation('2:183', { '2:182': 'a', '2:183': merged, '2:184': merged })).toBeNull();
    expect(wholeVerseTranslation('2:183', { '2:182': 'a', '2:183': 'b', '2:184': 'c' })).toBe('b');
  });
  it('zeigt nur kurze Verse in der Zeile', () => {
    expect(fitsRow(null)).toBe(false);
    expect(fitsRow('a'.repeat(SHORT_VERSE_CHARS))).toBe(true);
    expect(fitsRow('a'.repeat(SHORT_VERSE_CHARS + 1))).toBe(false);
  });
});

describe('Inhalte der Verwaltung', () => {
  const post = (id: string, at: string, draft = false) => ({ id, title: id, kind: 'news', publishedAt: at, draft, visibility: 'public' } as unknown as Post);
  const items = adminItems({
    posts: [post('p1', '2026-12-01T10:00:00Z'), post('p2', '2026-12-05T10:00:00Z', true)],
    polls: [{ id: 'u1', question: 'Frage', publishedAt: '2026-12-03T10:00:00Z', closed: false, voters: 1, visibility: 'members' } as unknown as Poll],
    challenges: [{ id: 'c1', title: 'Ch', publishedAt: '2026-12-04T10:00:00Z', draft: false, state: 'upcoming', visibility: 'public' } as unknown as Challenge],
    campaigns: [{ id: 's1', title: 'Sp', publishedAt: '2026-12-02T10:00:00Z', active: false, raisedCents: 5000, goalCents: 10000 } as unknown as Campaign],
  });
  const drafts = adminItems({
    posts: [],
    polls: [{ id: 'u2', question: 'Entwurf-Umfrage', publishedAt: '2026-12-06T10:00:00Z', closed: false, voters: 0, visibility: 'public', draft: true } as unknown as Poll],
    challenges: [{ id: 'c2', title: 'Entwurf-Challenge', publishedAt: '2026-12-07T10:00:00Z', draft: true, state: 'running', visibility: 'public' } as unknown as Challenge],
    campaigns: [{ id: 's2', title: 'Entwurf-Aktion', publishedAt: '2026-12-08T10:00:00Z', active: true, raisedCents: 0, goalCents: 10000, draft: true } as unknown as Campaign],
  });
  it('sortiert neueste zuerst und setzt Etiketten', () => {
    expect(items.map((i) => i.key)).toEqual(['post-p2', 'challenge-c1', 'poll-u1', 'campaign-s1', 'post-p1']);
    expect(items[0].status).toEqual(['draft']);
    expect(items[0].open).toEqual({ name: 'post', id: 'p2' });
    expect(items[1].status).toEqual(['upcoming', 'public']);
    expect(items[2].status).toEqual(['running', 'members']);
    expect(items[2].detail).toBe('1 Stimme');
    expect(items[3].status).toEqual(['ended']);
    expect(items[4].open).toEqual({ name: 'postDetail', id: 'p1' });
  });
  it('filtert nach Gruppe; Entwürfe nur unter „Entwürfe“', () => {
    expect(filterAdminItems(items, 'all')).toHaveLength(4);
    expect(filterAdminItems(items, 'draft').map((i) => i.key)).toEqual(['post-p2']);
    expect(filterAdminItems(items, 'post')).toHaveLength(1);
    expect(filterAdminItems(items, 'campaign')).toHaveLength(1);
  });
  it('führt Entwürfe jeder Art und öffnet dafür das Formular', () => {
    expect(filterAdminItems(drafts, 'draft').map((i) => i.open)).toEqual([
      { name: 'campaign', id: 's2' }, { name: 'challenge', id: 'c2' }, { name: 'poll', id: 'u2' },
    ]);
    expect(drafts.every((i) => i.status.join() === 'draft' && i.detail === null)).toBe(true);
    expect(filterAdminItems(drafts, 'all')).toEqual([]);
    expect(filterAdminItems(drafts, 'campaign')).toEqual([]);
  });
});
