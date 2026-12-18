import fs from 'fs';
import path from 'path';
import { createDemoApi } from '../data/demoApi';
import { createHttpApi } from '../data/httpApi';
import { flushUsage, setUsageEnabled, setUsageSender, track } from '../data/usage';
import { parseSettings } from '../domain/settings';
import { setLang } from '../i18n/lang';
import type { UsageReport } from '../domain/types';
import {
  areaShares, countsAsOpen, groupTotals, isEmptyReport, MAX_COUNT, MAX_ITEMS, monthAverage, monthLabel, monthSeries, monthShort, monthTrend,
  percentText, REOPEN_AFTER_MS, totalOf,
  USAGE_EVENTS, UsageBuffer, UsageItem, usageForRoute, usageForTab, usageLabel,
} from '../domain/usage';

jest.mock('../data/storage', () => ({ getDeviceId: async () => 'geraet-1234567890abcdef' }));

const UUID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';

describe('Nutzungsstatistik: was gezählt wird', () => {
  it('Unterseiten und Reiter ergeben die passenden Ereignisse, Editor und Verwaltung zählen nicht', () => {
    expect(usageForRoute({ name: 'postDetail', id: UUID })).toEqual({ event: 'postView', ref: UUID });
    expect(usageForRoute({ name: 'campaignDetail', id: 'c1' })).toEqual({ event: 'campaignView', ref: 'c1' });
    expect(usageForRoute({ name: 'surah' })).toEqual({ event: 'quranOpen' });
    expect(usageForRoute({ name: 'dua' })).toEqual({ event: 'duaView' });
    expect(usageForRoute({ name: 'donateForm' })).toEqual({ event: 'donateOpen' });
    for (const name of ['post', 'admin', 'usage', 'errors', 'members', 'login']) expect(usageForRoute({ name })).toBeNull();
    expect(['start', 'prayer', 'read', 'calendar', 'donate', 'profile'].map(usageForTab)).toEqual([null, 'prayerView', 'readView', 'calendarView', 'donateView', null]);
  });

  it('eine neue App-Öffnung zählt nach dem Start und erst nach 30 Minuten im Hintergrund', () => {
    expect(countsAsOpen(null, 0)).toBe(true);
    expect(countsAsOpen(1000, 1000 + REOPEN_AFTER_MS - 1)).toBe(false);
    expect(countsAsOpen(1000, 1000 + REOPEN_AFTER_MS)).toBe(true);
  });

  it('die Liste der Ereignisse ist dieselbe wie im Backend (sonst lehnt der Server die Sendung ab)', () => {
    const cs = fs.readFileSync(path.join(__dirname, '../../../backend/DMZ.Community.Api/Services/Usage.cs'), 'utf8');
    const backend = [...cs.matchAll(/"([a-zA-Z]+)"/g)].map((m) => m[1]).filter((n) => n !== 'Europe').sort();
    expect(USAGE_EVENTS.map((e) => e.id).sort()).toEqual(backend);
  });
});

describe('Nutzungsstatistik: Puffer', () => {
  it('fasst gleiche Ereignisse zusammen und behält Bezüge nur bei Beiträgen und Aktionen mit echter ID', () => {
    const b = new UsageBuffer();
    b.add('appOpen'); b.add('appOpen');
    b.add('postView', UUID.toUpperCase()); b.add('postView', UUID);
    b.add('postView', 'p1');
    b.add('appOpen', UUID);
    expect(b.size).toBe(6);
    expect(b.take()).toEqual([{ name: 'appOpen', count: 3 }, { name: 'postView', ref: UUID, count: 2 }, { name: 'postView', count: 1 }]);
    expect(b.size).toBe(0);
    expect(b.take()).toEqual([]);
  });

  it('hält sich an die Grenzen des Servers und legt nicht Gesendetes zurück', () => {
    const b = new UsageBuffer();
    for (let i = 0; i < MAX_COUNT + 5; i++) b.add('quranPage');
    expect(b.take()).toEqual([{ name: 'quranPage', count: MAX_COUNT }]);

    const ids = Array.from({ length: MAX_ITEMS + 3 }, (_, i) => `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`);
    for (const id of ids) b.add('postView', id);
    const items = b.take();
    expect(items).toHaveLength(MAX_ITEMS);

    b.add('appOpen');
    b.restore([...items, { name: 'appOpen', count: 4 }]);
    const again = b.take();
    expect(again).toHaveLength(MAX_ITEMS);
    expect(again.find((x) => x.name === 'appOpen')?.count).toBe(5);
  });
});

describe('Nutzungsstatistik: Senden', () => {
  afterEach(() => { setUsageSender(null); setUsageEnabled(true); });

  it('sendet gesammelt, behält die Zähler bei einem Fehler und zählt nichts, wenn abgeschaltet', async () => {
    const sent: UsageItem[][] = [];
    let fail = true;
    setUsageSender(async (items) => { if (fail) throw new Error('offline'); sent.push(items); });
    track('duaView'); track('duaView');
    await flushUsage();
    expect(sent).toEqual([]);
    fail = false;
    await flushUsage();
    expect(sent).toEqual([[{ name: 'duaView', count: 2 }]]);

    track('appOpen');
    setUsageEnabled(false);
    track('appOpen');
    await flushUsage();
    expect(sent).toHaveLength(1);
  });

  it('HttpApi schickt Zähler ohne Anmeldung und ohne Geräte-ID', async () => {
    const calls: { url: string; init: RequestInit & { headers: Record<string, string> } }[] = [];
    global.fetch = jest.fn((url: string, init: never) => { calls.push({ url, init }); return Promise.resolve(new Response(null, { status: 204 })); }) as unknown as typeof fetch;
    const api = createHttpApi({ baseUrl: 'https://api.test', getToken: () => 'tok', timeoutMs: 50 });
    await api.sendUsage([]);
    expect(calls).toHaveLength(0);
    await api.sendUsage([{ name: 'appOpen', count: 2 }]);
    expect(calls[0].url).toBe('https://api.test/api/usage');
    expect(calls[0].init.headers.Authorization).toBeUndefined();
    expect(calls[0].init.headers['X-Device-Id']).toBeUndefined();
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ events: [{ name: 'appOpen', count: 2 }] });

    global.fetch = jest.fn(() => Promise.resolve(new Response(JSON.stringify({ title: 'Unbekanntes Ereignis.' }), { status: 400 }))) as unknown as typeof fetch;
    await expect(api.sendUsage([{ name: 'appOpen', count: 1 }])).rejects.toThrow('Unbekanntes Ereignis.');
  });

  it('die Statistik ist ab Werk an und lässt sich abschalten', () => {
    expect(parseSettings(null).usageStats).toBe(true);
    expect(parseSettings(JSON.stringify({ language: 'de' })).usageStats).toBe(true);
    expect(parseSettings(JSON.stringify({ usageStats: false })).usageStats).toBe(false);
  });
});

describe('Nutzungsstatistik: Auswertung für die Verwaltung', () => {
  const report: UsageReport = {
    from: '2026-10-01', to: '2026-12-18', top: [],
    months: [
      { month: '2026-10', counts: { appOpen: 40, quranOpen: 5 } },
      { month: '2026-11', counts: { appOpen: 80 } },
      { month: '2026-12', counts: { appOpen: 20, postView: 7 } },
    ],
  };

  it('summiert über den Zeitraum und liefert die Monatsreihe, ältester zuerst, mit Durchschnitt ohne laufenden Monat', () => {
    expect(totalOf(report, 'appOpen')).toBe(140);
    expect(totalOf(report, 'donateDone')).toBe(0);
    const points = monthSeries(report.months, 'appOpen');
    expect(points).toEqual([
      { month: '2026-10', label: 'Okt 2026', short: 'Okt', value: 40 },
      { month: '2026-11', label: 'Nov 2026', short: 'Nov', value: 80 },
      { month: '2026-12', label: 'Dez 2026', short: 'Dez', value: 20 },
    ]);
    expect(monthAverage(points)).toBe(60);
    expect(monthAverage(points.slice(0, 1))).toBe(40);
    expect(monthAverage([])).toBe(0);
    expect(monthSeries([{ month: '2026-12', counts: {} }], 'appOpen')[0].value).toBe(0);
    expect(monthLabel('kaputt')).toBe('kaputt');
  });

  it('Monatsnamen folgen der App-Sprache', () => {
    setLang('tr');
    expect(monthShort('2026-12')).toBe('Ara');
    setLang('ar');
    expect(monthLabel('2026-03')).toBe('مارس 2026');
    setLang('de');
    expect(monthShort('2026-05')).toBe('Mai');
  });

  it('Trend: letzter abgeschlossener Monat gegenüber dem davor, ohne Vergleich null', () => {
    expect(monthTrend(report.months, 'appOpen')).toEqual({ month: '2026-11', pct: 100 });
    expect(monthTrend(report.months, 'postView')).toBeNull(); // Vormonat 0
    expect(monthTrend(report.months.slice(1), 'appOpen')).toBeNull(); // nur ein abgeschlossener Monat
    expect(monthTrend([{ month: '2026-09', counts: { appOpen: 80 } }, { month: '2026-10', counts: { appOpen: 20 } }, { month: '2026-11', counts: {} }], 'appOpen')).toEqual({ month: '2026-10', pct: -75 });
  });

  it('Anteile nach Bereich: feste Reihenfolge, ohne App-Öffnungen und einzelne Koranseiten, Summe 1', () => {
    const r: UsageReport = { ...report, months: [{ month: '2026-12', counts: { appOpen: 500, postView: 6, linkOpen: 2, quranOpen: 2, quranPage: 300, pollVote: 0 } }] };
    const shares = areaShares(r);
    expect(shares.map((s) => s.group)).toEqual(['Inhalte', 'Spenden', 'Koran und Gebet', 'Mitmachen']);
    expect(shares.map((s) => s.value)).toEqual([8, 0, 2, 0]);
    expect(shares.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1);
    expect(shares[0].share).toBeCloseTo(0.8);
    expect(areaShares({ ...r, months: [] }).every((s) => s.share === 0)).toBe(true);
    expect([0, 0.003, 0.2, 1].map(percentText)).toEqual(['0 %', '< 1 %', '20 %', '100 %']);
  });

  it('gruppiert nach Bereichen und lässt leere Bereiche weg', () => {
    const groups = groupTotals(report);
    expect(groups.map((g) => g.group)).toEqual(['App', 'Inhalte', 'Koran und Gebet']);
    expect(groups[0].rows[0]).toEqual({ id: 'appOpen', label: 'App geöffnet', value: 140, share: 1, series: [40, 80, 20] });
    expect(usageLabel('quranOpen')).toBe('Koran geöffnet');
    expect(usageLabel('neu')).toBe('neu');
    expect(isEmptyReport(report)).toBe(false);
    expect(isEmptyReport({ ...report, months: [{ month: '2026-12', counts: {} }] })).toBe(true);
  });

  it('Demo-Modus: Beispielzahlen, eigene Zählungen im laufenden Monat, nur für Admins, zurücksetzbar', async () => {
    let token: string | null = null;
    const api = createDemoApi(() => token, () => Date.parse('2026-12-14T12:00:00Z'));
    await expect(api.admin.usage(6)).rejects.toMatchObject({ status: 401 });
    token = (await api.login('mitglied@demo.test', 'demo1234')).token;
    await expect(api.admin.usage(6)).rejects.toMatchObject({ status: 403 });
    token = (await api.login('admin@demo.test', 'demo1234')).token;

    const before = (await api.admin.usage(1)).months[0].counts.appOpen;
    await api.sendUsage([{ name: 'appOpen', count: 3 }]);
    const r = await api.admin.usage(3);
    expect(r.months.map((m) => m.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(r.months[2].counts.appOpen).toBe(before + 3);
    expect(r.months[1].counts.appOpen).toBeGreaterThan(0);
    expect(r.top.length).toBeGreaterThan(0);
    expect((await api.admin.usage(99)).months).toHaveLength(24);

    await api.admin.clearUsage();
    const empty = await api.admin.usage(6);
    expect(isEmptyReport(empty)).toBe(true);
    expect(empty.top).toEqual([]);
    await api.sendUsage([{ name: 'duaView', count: 1 }]);
    expect((await api.admin.usage(1)).months[0].counts).toEqual({ duaView: 1 });
  });
});
