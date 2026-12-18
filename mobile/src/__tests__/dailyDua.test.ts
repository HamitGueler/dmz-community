import { DAILY_DUAS, DAILY_MAX_WORDS, duaOfDay, duaTranslation, DUAS, duaWordCount } from '../domain/duas';
import { duaFromWidgetUrl, duaWidgetPart, parseWidgetModel, shortDuaSource, tabFromWidgetUrl } from '../domain/widgets';

const day = (offset: number) => new Date(Date.UTC(2026, 11, 17 + offset)).toISOString().slice(0, 10);

describe('Bittgebet des Tages', () => {
  it('ist für einen Tag immer dasselbe und wechselt täglich', () => {
    expect(duaOfDay('2026-12-17').id).toBe(duaOfDay('2026-12-17').id);
    for (let i = 0; i < 60; i++) expect(duaOfDay(day(i)).id).not.toBe(duaOfDay(day(i + 1)).id);
  });

  it('nimmt nur kurze Gebete und kommt in einer Runde an jedem genau einmal vorbei', () => {
    expect(DAILY_DUAS.length).toBeGreaterThan(40);
    expect(DAILY_DUAS.every((d) => duaWordCount(d) <= DAILY_MAX_WORDS)).toBe(true);
    const seen = new Set(Array.from({ length: DAILY_DUAS.length }, (_, i) => duaOfDay(day(i)).id));
    expect(seen.size).toBe(DAILY_DUAS.length);
  });

  it('Monats- und Jahreswechsel funktionieren', () => {
    expect(() => duaOfDay('2027-01-01')).not.toThrow();
    expect(() => duaOfDay('1999-12-31')).not.toThrow();
    expect(DUAS).toContain(duaOfDay('2077-06-30'));
  });

  it('schneidet die Übersetzung auf die Bitte zu (2:201 beginnt bei „Unser Herr“)', () => {
    const d = DUAS.find((x) => x.id === 'dunya')!;
    const html = 'Und unter ihnen gibt es manche, die sagen: &quot;Unser Herr, gib uns im Diesseits Gutes und im Jenseits Gutes und bewahre uns vor der Strafe des (Höllen)feuers!&quot;';
    expect(duaTranslation(d, { '2:201': html }, 'de')).toEqual({ text: 'Unser Herr, gib uns im Diesseits Gutes und im Jenseits Gutes und bewahre uns vor der Strafe des (Höllen)feuers!', exact: true });
  });

  it('Verse mit gemeinsamer Übersetzung erscheinen nur einmal', () => {
    const d = DUAS.find((x) => x.id === 'sadr')!;
    const same = 'Er sagte: &quot;Mein Herr, weite mir meine Brust, und erleichtere mir meine Angelegenheit.&quot;';
    const t = duaTranslation(d, { '20:25': same, '20:26': same, '20:27': '', '20:28': '' }, 'de');
    expect(t.text.match(/Mein Herr/g)).toHaveLength(1);
  });
});

describe('Widget „Bittgebet des Tages“', () => {
  const d = DUAS.find((x) => x.id === 'sadr')!;
  it('Quelle kurz, ohne Übersetzung die Umschrift', () => {
    expect(shortDuaSource(d)).toBe('Sure 20, Verse 25–28');
    expect(shortDuaSource(DUAS.find((x) => x.id === 'ilm')!)).toBe('Sure 20, Vers 114');
    expect(duaWidgetPart(d, '2026-12-17', null)).toMatchObject({ text: d.translit, translated: false });
    expect(duaWidgetPart(d, '2026-12-17', ' Mein Herr … ')).toMatchObject({ text: 'Mein Herr …', translated: true });
  });
  it('Link öffnet das Gebet; fremde Links werden ignoriert', () => {
    expect(duaFromWidgetUrl('dmz-community://dua/baqara-ende')).toBe('baqara-ende');
    expect(duaFromWidgetUrl('dmz-community://dua/../x')).toBeNull();
    expect(duaFromWidgetUrl('https://example.org/dua/x')).toBeNull();
    expect(tabFromWidgetUrl('dmz-community://dua/ilm')).toBeNull();
  });
  it('alte gespeicherte Stände ohne Bittgebet bleiben lesbar', () => {
    expect(parseWidgetModel(JSON.stringify({ computedAt: 'x', prayer: null, campaign: null, events: [] }))).not.toBeNull();
  });
});
