import { buildWidgetModel, duaFit, eventRows, mabrukPostId, parseWidgetModel, prayerListFits, tabFromWidgetUrl, upcomingEvents, WidgetInput, widgetShape } from '../domain/widgets';
import { prayerDay } from '../domain/prayerCalc';
import { Campaign, EMPTY_RICH, Post } from '../domain/types';

const today = prayerDay('2026-12-15', 52.52, 13.405);
const tomorrow = prayerDay('2026-12-16', 52.52, 13.405);
const ms = (id: string, day = today) => new Date(day.times.find((t) => t.id === id)!.at).getTime();

const campaign = (over: Partial<Campaign>): Campaign => ({
  id: 'c', title: 'Neue Küche', description: null, goalCents: 2_000_000, raisedCents: 1_245_000, donorCount: 3, endsAt: null, active: true, version: 1, publishedAt: '2026-12-01T10:00:00Z', rich: EMPTY_RICH, ...over,
});
const event = (over: Partial<Post>): Post => ({
  id: 'e', kind: 'event', title: 'Vortrag & Tee', body: '', visibility: 'public', publishedAt: '2026-12-01T10:00:00Z',
  startsAt: '2026-12-18T18:30:00Z', endsAt: '2026-12-18T20:00:00Z', place: 'Gemeindesaal', category: null, version: 1, reactionCount: 0, reacted: false, rich: EMPTY_RICH, ...over,
});
const input = (now: number, over: Partial<WidgetInput> = {}): WidgetInput => ({ now, placeName: 'Berlin-Mitte', today, tomorrow, campaigns: [], events: [], ...over });

describe('Widget: nächstes Gebet', () => {
  it('kurz vor Asr: Asr ist das nächste Gebet, danach Maghrib, Asr in der Zeile hervorgehoben', () => {
    const m = buildWidgetModel(input(ms('asr') - 60_000)).prayer!;
    expect(m.next?.id).toBe('asr');
    expect(m.after?.id).toBe('maghrib');
    expect(m.nextIsTomorrow).toBe(false);
    expect(m.times.map((t) => t.id)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(m.times.filter((t) => t.isNext).map((t) => t.id)).toEqual(['asr']);
    expect(m.dateLabel).toBe('Di, 15.12.');
  });
  it('der Sonnenaufgang ist kein Gebet: nach Fadschr kommt Zuhr', () => {
    expect(buildWidgetModel(input(ms('fajr') + 60_000)).prayer!.next?.id).toBe('dhuhr');
  });
  it('nach Ischa: Fadschr von morgen, Zeile und Datum zeigen morgen', () => {
    const m = buildWidgetModel(input(ms('isha') + 60_000)).prayer!;
    expect(m.next?.id).toBe('fajr');
    expect(m.next?.time).toBe(tomorrow.times[0].time);
    expect(m.nextIsTomorrow).toBe(true);
    expect(m.dateLabel).toBe('Mi, 16.12.');
  });
  it('nach Ischa ohne Folgetag: kein nächstes Gebet, aber kein Absturz', () => {
    const m = buildWidgetModel(input(ms('isha') + 60_000, { tomorrow: null })).prayer!;
    expect(m.next).toBeNull();
  });
  it('bei Ischa ist das nächste danach Fadschr von morgen', () => {
    expect(buildWidgetModel(input(ms('isha') - 60_000)).prayer!.after?.id).toBe('fajr');
  });
  it('ohne Gebetszeiten: Leerzustand', () => expect(buildWidgetModel(input(0, { today: null })).prayer).toBeNull());
});

describe('Widget: Spendenziel', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  it('Prozent und Beträge über format.ts', () => {
    expect(buildWidgetModel(input(now, { campaigns: [campaign({})] })).campaign).toEqual({ id: 'c', title: 'Neue Küche', percent: 62, raisedText: '12.450 €', goalText: '20.000 €' });
  });
  it('abgelaufene, inaktive und erreichte Aktionen treten zurück', () => {
    const list = [
      campaign({ id: 'alt', endsAt: '2026-12-01T00:00:00Z' }), campaign({ id: 'aus', active: false }),
      campaign({ id: 'voll', raisedCents: 2_000_000 }), campaign({ id: 'offen', raisedCents: 10 }),
    ];
    expect(buildWidgetModel(input(now, { campaigns: list })).campaign?.id).toBe('offen');
    expect(buildWidgetModel(input(now, { campaigns: [list[2]] })).campaign?.percent).toBe(100);
  });
  it('keine Aktion oder Ladefehler: Leerzustand', () => {
    expect(buildWidgetModel(input(now, { campaigns: [] })).campaign).toBeNull();
    expect(buildWidgetModel(input(now, { campaigns: null })).campaign).toBeNull();
  });
});

describe('Widget: nächste Termine', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  it('sortiert, höchstens drei, vergangene weg, Datum in Berliner Zeit', () => {
    const list = [
      event({ id: 'spaet', startsAt: '2026-12-25T10:00:00Z', endsAt: null }),
      event({ id: 'vorbei', startsAt: '2026-12-14T10:00:00Z', endsAt: '2026-12-14T11:00:00Z' }),
      event({ id: 'fr' }),
      event({ id: 'sa', startsAt: '2026-12-19T12:00:00Z', endsAt: null, place: null }),
      event({ id: 'so', startsAt: '2026-12-20T12:00:00Z', endsAt: null }),
      event({ id: 'ohneZeit', startsAt: null }),
    ];
    const e = buildWidgetModel(input(now, { events: list })).events;
    expect(e.map((x) => x.id)).toEqual(['fr', 'sa', 'so']);
    expect(e[0]).toMatchObject({ weekday: 'FR', day: '18', month: 'Dez', time: '19:30', place: 'Gemeindesaal' });
  });
  it('ein laufender Termin bleibt bis zum Ende stehen', () => {
    const e = buildWidgetModel(input(Date.parse('2026-12-18T19:00:00Z'), { events: [event({})] })).events;
    expect(e.map((x) => x.id)).toEqual(['e']);
  });
  it('gespeicherter Stand: vergangene Termine fallen weg', () => {
    const e = buildWidgetModel(input(now, { events: [event({})] })).events;
    expect(upcomingEvents(e, Date.parse('2026-12-18T21:00:00Z'))).toEqual([]);
    expect(upcomingEvents(e, now)).toHaveLength(1);
  });
});

describe('Gespeicherter Widget-Stand', () => {
  it('liest, was gespeichert wurde, und lehnt Kaputtes ab', () => {
    const m = buildWidgetModel(input(Date.parse('2026-12-15T12:00:00Z'), { campaigns: [campaign({})], events: [event({})] }));
    expect(parseWidgetModel(JSON.stringify(m))).toEqual(m);
    expect(parseWidgetModel(null)).toBeNull();
    expect(parseWidgetModel('{kaputt')).toBeNull();
    expect(parseWidgetModel('{"computedAt":"x"}')).toBeNull();
  });
});

describe('Links aus Widgets und Mitteilungen', () => {
  it('Widget-Link wählt nur bekannte Reiter', () => {
    expect(tabFromWidgetUrl('dmz-community://tab/prayer')).toBe('prayer');
    expect(tabFromWidgetUrl('dmz-community://tab/donate?x=1')).toBe('donate');
    expect(tabFromWidgetUrl('dmz-community://tab/admin')).toBeNull();
    expect(tabFromWidgetUrl('dmz-community://tab/prayerx')).toBeNull();
    expect(tabFromWidgetUrl('https://example.org/tab/prayer')).toBeNull();
    expect(tabFromWidgetUrl(null)).toBeNull();
  });
  it('„Mabruk senden“ nur für Familiennachrichten mit Beitrags-ID', () => {
    expect(mabrukPostId({ kind: 'family', postId: 'p2' })).toBe('p2');
    expect(mabrukPostId({ kind: 'news', postId: 'p2' })).toBeNull();
    expect(mabrukPostId({ kind: 'family' })).toBeNull();
    expect(mabrukPostId({ kind: 'family', postId: 'x'.repeat(65) })).toBeNull();
    expect(mabrukPostId(null)).toBeNull();
  });
});

describe('Widget-Größe und Layout', () => {
  const fb = { width: 300, height: 73 };
  it('nimmt die Standardgröße, wenn der Launcher nichts (oder Unsinn) meldet', () => {
    expect(widgetShape(null, fb)).toEqual({ w: 300, h: 73, wide: true, tall: false });
    expect(widgetShape({ width: 0, height: NaN }, fb).w).toBe(300);
  });
  it('rechnet mit großer Schrift kleiner: 4 × 2 bei 160 % gilt nicht mehr als hoch', () => {
    expect(widgetShape({ width: 300, height: 150 }, fb).tall).toBe(true);
    expect(widgetShape({ width: 300, height: 150, fontScale: 1.6 }, fb).tall).toBe(false);
    expect(widgetShape({ width: 146, height: 73 }, fb).wide).toBe(false);
  });
  it('Gebetsliste untereinander nur, wenn sie schmal und hoch genug ist', () => {
    expect(prayerListFits(widgetShape({ width: 160, height: 170 }, fb))).toBe(true);
    expect(prayerListFits(widgetShape({ width: 160, height: 120 }, fb))).toBe(false);
    expect(prayerListFits(widgetShape({ width: 300, height: 170 }, fb))).toBe(false);
  });
  it('Termine: eine Zeile flach, bis zu drei hoch', () => {
    expect(eventRows(widgetShape({ width: 300, height: 73 }, fb))).toBe(1);
    expect(eventRows(widgetShape({ width: 300, height: 160 }, fb))).toBe(3);
    expect(eventRows(widgetShape({ width: 300, height: 110 }, fb))).toBe(1);
  });
  it('Bittgebet: kurzer Text bleibt groß, langer wird kleiner, ganz knapp mindestens eine Zeile', () => {
    const wide1 = widgetShape({ width: 300, height: 90 }, fb);
    expect(duaFit('Mein Herr, lass mich nicht allein.', wide1).fontSize).toBe(13);
    const long = 'Unser Herr, gib uns im Diesseits Gutes und im Jenseits Gutes und bewahre uns vor der Strafe des (Höllen)feuers.';
    const fit = duaFit(long, wide1);
    expect(fit.fontSize).toBeLessThan(13);
    expect(fit.maxLines).toBeGreaterThanOrEqual(2);
    expect(duaFit(long, widgetShape({ width: 300, height: 170 }, fb)).fontSize).toBeGreaterThanOrEqual(14);
    expect(duaFit(long, widgetShape({ width: 110, height: 40 }, fb)).maxLines).toBe(1);
  });
});
