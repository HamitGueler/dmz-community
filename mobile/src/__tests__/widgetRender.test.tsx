// Baut die echten Widget-Bäume wie die Bibliothek auf dem Handy (ohne Android): fängt Fragmente, Hooks und fehlende Daten ab.
import { buildWidgetModel, duaWidgetPart } from '../domain/widgets';
import { DUAS } from '../domain/duas';
import { prayerDay } from '../domain/prayerCalc';
import { EMPTY_RICH } from '../domain/types';
import { renderWidget, WIDGET_NAMES } from '../widgets/Widgets';
import type { WidgetSize } from '../domain/widgets';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Nicht öffentlich exportiert; dieselbe Funktion nutzt die Bibliothek vor dem Zeichnen auf dem Handy.
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree') as { buildWidgetTree: (el: React.JSX.Element) => unknown };

type Tree = { type: string; props: Record<string, unknown>; children?: Tree[] };
const texts = (t: Tree): string[] => [...(t.type === 'TextWidget' ? [String(t.props.text)] : []), ...(t.children ?? []).flatMap(texts)];

const now = Date.parse('2026-12-15T12:00:00Z');
const full = { ...buildWidgetModel({
  now, placeName: 'Berlin-Mitte', today: prayerDay('2026-12-15', 52.52, 13.405), tomorrow: prayerDay('2026-12-16', 52.52, 13.405),
  campaigns: [{ id: 'c', title: 'Neue Küche', description: null, goalCents: 2_000_000, raisedCents: 1_245_000, donorCount: 3, endsAt: null, active: true, version: 1, publishedAt: '2026-12-01T00:00:00Z', rich: EMPTY_RICH }],
  events: [
    { id: 'e1', kind: 'event', title: 'Vortrag & Tee', body: '', visibility: 'public', publishedAt: '2026-12-01T00:00:00Z', startsAt: '2026-12-18T18:30:00Z', endsAt: null, place: 'Gemeindesaal', category: null, version: 1, reactionCount: 0, reacted: false, rich: EMPTY_RICH },
    { id: 'e2', kind: 'event', title: 'Winter-Basar', body: '', visibility: 'public', publishedAt: '2026-12-01T00:00:00Z', startsAt: '2026-12-19T12:00:00Z', endsAt: null, place: null, category: null, version: 1, reactionCount: 0, reacted: false, rich: EMPTY_RICH },
  ],
}), dua: duaWidgetPart(DUAS.find((d) => d.id === 'dunya')!, '2026-12-15', 'Unser Herr, gib uns im Diesseits Gutes und im Jenseits Gutes und bewahre uns vor der Strafe des (Höllen)feuers.') };
const empty = buildWidgetModel({ now, placeName: 'Berlin-Mitte', today: null, tomorrow: null, campaigns: [], events: [] });

// Größen wie auf dem Startbildschirm (2 × 1, 4 × 1, 4 × 2), auf dem Sperrbildschirm (2 × 2) und mit großer Schrift.
const SIZES: [string, WidgetSize | null][] = [
  ['Standardgröße', null], ['2 × 1', { width: 146, height: 73 }], ['2 × 2', { width: 160, height: 170 }],
  ['4 × 1', { width: 300, height: 73 }], ['4 × 2', { width: 300, height: 160 }], ['4 × 1 mit 130 % Schrift', { width: 300, height: 73, fontScale: 1.3 }],
];

describe.each(WIDGET_NAMES)('Widget %s', (name) => {
  it.each(SIZES.flatMap(([sz, size]) => ([['mit Daten', full], ['leer', empty], ['ohne gespeicherten Stand', null]] as const).map(([what, model]) => [`${what}, ${sz}`, model, size] as const)))('lässt sich %s hell und dunkel bauen', (_, model, size) => {
    const { light, dark } = renderWidget(name, model, size);
    const l = buildWidgetTree(light) as unknown as Tree;
    const d = buildWidgetTree(dark) as unknown as Tree;
    expect(l.type).toBe('LinearLayoutWidget'); // FlexWidget heißt im Baum so
    expect(texts(l)).toEqual(texts(d));
    expect(texts(l).every((s) => s.length > 0 && !s.includes('undefined') && !s.includes('null'))).toBe(true);
    expect(String(l.props.accessibilityLabel ?? '')).not.toBe('');
  });
});

const all = (n: (typeof WIDGET_NAMES)[number], size?: WidgetSize, model = full) => texts(buildWidgetTree(renderWidget(n, model, size).light) as unknown as Tree);

it('zeigt die Werte aus der Vorschau', () => {
  expect(all('DmzSpende')).toEqual(expect.arrayContaining(['Neue Küche', '62 %', '12.450 €', ' / 20.000 €']));
  expect(all('DmzTermine')).toEqual(expect.arrayContaining(['FR', '18', 'Dez', 'Vortrag & Tee', '19:30 · Gemeindesaal', 'Sa 19. Winter-Basar · 13:00']));
    expect(all('DmzDua').some((t) => t.startsWith('Unser Herr, gib uns'))).toBe(true);
  expect(all('DmzGebetszeiten')).toEqual(expect.arrayContaining(['Gebetszeiten heute', 'Di, 15.12.', 'Fadschr', 'Ischa']));
});

describe('Gebetszeiten: ein Widget, Layout nach Größe', () => {
  it('klein (2 × 1) wie das frühere Widget „Nächstes Gebet“: nächstes und übernächstes Gebet', () => {
    const t = all('DmzGebetszeiten', { width: 146, height: 73 });
    expect(t).toEqual(expect.arrayContaining(['Nächstes Gebet', 'Asr']));
    expect(t.some((x) => /^danach Maghrib \d\d:\d\d$/.test(x))).toBe(true);
    expect(t).not.toContain('Fadschr');
  });
  it('breit (4 × 1): alle fünf Zeiten in einer Zeile', () => {
    expect(all('DmzGebetszeiten', { width: 300, height: 73 })).toEqual(expect.arrayContaining(['Gebetszeiten heute', 'Fadschr', 'Zuhr', 'Asr', 'Maghrib', 'Ischa']));
  });
  it('schmal und hoch (Sperrbildschirm 2 × 2): nächstes Gebet und die Liste', () => {
    const t = all('DmzGebetszeiten', { width: 160, height: 170 });
    expect(t).toEqual(expect.arrayContaining(['Nächstes Gebet', 'Fadschr', 'Ischa']));
  });
  it('breit und hoch: nächstes Gebet groß über der Zeile', () => {
    const t = all('DmzGebetszeiten', { width: 300, height: 160 });
    expect(t.filter((x) => x === 'Asr')).toHaveLength(2);
    expect(t).toContain('Nächstes Gebet · Berlin-Mitte');
  });
});

it('Termine: höher gezogen zeigt es mehrere Termine untereinander', () => {
  const t = all('DmzTermine', { width: 300, height: 160 });
  expect(t).toEqual(expect.arrayContaining(['Nächste Termine', 'Vortrag & Tee', 'Winter-Basar']));
});

it('Bittgebet: Überschrift und Quelle klein unter dem Text, kein eigener Kopf', () => {
  expect(all('DmzDua', { width: 300, height: 160 })).toContain('Bittgebet des Tages · Sure 2, Vers 201');
  // Ganz flach (4 × 1 bei 73 dp) passt das lange Gebet nur ohne Fußzeile ganz.
  expect(all('DmzDua', { width: 300, height: 73 })).toHaveLength(1);
});

describe('Sprache der App', () => {
  const tr = { ...full, lang: 'tr' as const };
  const ar = { ...full, lang: 'ar' as const };
  it('Türkisch: Beschriftungen und Gebetsnamen übersetzt', () => {
    expect(all('DmzGebetszeiten', { width: 300, height: 73 }, tr)).toEqual(expect.arrayContaining(['Bugünün namaz vakitleri', 'Sabah']));
  });
  it('Arabisch: übersetzt und gespiegelt (Uhrzeit links vom Namen)', () => {
    const tree = buildWidgetTree(renderWidget('DmzGebetszeiten', ar, { width: 146, height: 73 }).light) as unknown as Tree;
    const t = texts(tree);
    expect(t).toContain('الصلاة القادمة');
    const asr = t.findIndex((x) => x === 'العصر'); const time = t.findIndex((x) => /^\d\d:\d\d$/.test(x));
    expect(time).toBeGreaterThanOrEqual(0);
    expect(time).toBeLessThan(asr);
  });
});
