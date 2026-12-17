// Baut die echten Widget-Bäume wie die Bibliothek auf dem Handy (ohne Android): fängt Fragmente, Hooks und fehlende Daten ab.
import { buildWidgetModel, duaWidgetPart } from '../domain/widgets';
import { DUAS } from '../domain/duas';
import { prayerDay } from '../domain/prayerCalc';
import { EMPTY_RICH } from '../domain/types';
import { renderWidget, WIDGET_NAMES } from '../widgets/Widgets';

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

describe.each(WIDGET_NAMES)('Widget %s', (name) => {
  it.each([['mit Daten', full], ['leer', empty], ['ohne gespeicherten Stand', null]] as const)('lässt sich %s hell und dunkel bauen', (_, model) => {
    const { light, dark } = renderWidget(name, model);
    const l = buildWidgetTree(light) as unknown as Tree;
    const d = buildWidgetTree(dark) as unknown as Tree;
    expect(l.type).toBe('LinearLayoutWidget'); // FlexWidget heißt im Baum so
    expect(texts(l)).toEqual(texts(d));
    expect(texts(l).every((s) => s.length > 0 && !s.includes('undefined') && !s.includes('null'))).toBe(true);
    expect(String(l.props.accessibilityLabel ?? '')).not.toBe('');
  });
});

it('zeigt die Werte aus der Vorschau', () => {
  const all = (n: (typeof WIDGET_NAMES)[number]) => texts(buildWidgetTree(renderWidget(n, full).light) as unknown as Tree);
  expect(all('DmzGebet')).toEqual(expect.arrayContaining(['Nächstes Gebet', 'Asr']));
  expect(all('DmzSpende')).toEqual(expect.arrayContaining(['Neue Küche', '62 %', '12.450 €', ' / 20.000 €']));
  expect(all('DmzTermine')).toEqual(expect.arrayContaining(['FR', '18', 'Dez', 'Vortrag & Tee', '19:30 · Gemeindesaal', 'Sa 19. Winter-Basar · 13:00']));
  expect(all('DmzDua')).toEqual(expect.arrayContaining(['Bittgebet des Tages', 'Sure 2, Vers 201']));
  expect(all('DmzDua').some((t) => t.startsWith('Unser Herr, gib uns'))).toBe(true);
  expect(all('DmzGebetszeiten')).toEqual(expect.arrayContaining(['Gebetszeiten heute', 'Di, 15.12.', 'Fadschr', 'Ischa']));
});
