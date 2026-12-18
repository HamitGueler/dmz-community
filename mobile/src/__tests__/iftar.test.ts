import { fastingDaysBetween, IFTAR_VERSES, iftarContent, iftarMessage, iftarRefs, iftarTranslationId, verseTranslation } from '../domain/iftar';
import { DAILY_DUAS } from '../domain/duas';
import { verseText } from '../domain/quran';
import { parseSettings } from '../domain/settings';
import { setLang } from '../i18n/lang';

describe('Iftar an Fastentagen', () => {
  afterEach(() => setLang('de'));

  it('Ramadan 1448 (8.2. bis 9.3.2027): jeder Tag ist Fastentag, Eid al-Fitr nicht', () => {
    const days = fastingDaysBetween('2027-02-01', '2027-03-15');
    expect(days).toContain('2027-02-08');
    expect(days).toContain('2027-03-08');
    expect(days).not.toContain('2027-03-09'); // Eid al-Fitr
    expect(days.filter((d) => d >= '2027-02-08' && d <= '2027-03-08')).toHaveLength(29);
  });

  it('weiße Tage, Montag und Donnerstag sind Fastentage; Freitag allein nicht', () => {
    const days = fastingDaysBetween('2026-12-14', '2026-12-31');
    expect(days).toEqual(expect.arrayContaining(['2026-12-14', '2026-12-17', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28', '2026-12-31']));
    expect(days).not.toContain('2026-12-18');
    expect(new Set(days).size).toBe(days.length);
  });

  it('Opferfest und Taschrik sind keine Fastentage, Arafat schon', () => {
    const days = fastingDaysBetween('2027-05-10', '2027-05-22');
    expect(days).toContain('2027-05-15'); // 9. Dhu l-Hiddscha 1448 (Umm al-Qura)
    for (const d of ['2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19']) expect(days).not.toContain(d);
  });

  it('Bittgebet und Vers wechseln sich täglich ab, alle Verse kommen dran', () => {
    const kinds = ['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11'].map((d) => iftarContent(d).kind);
    expect(kinds[0]).not.toBe(kinds[1]);
    expect(kinds[1]).not.toBe(kinds[2]);
    expect(kinds[2]).not.toBe(kinds[3]);
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) { const c = iftarContent(new Date(Date.UTC(2027, 1, 8 + i)).toISOString().slice(0, 10)); if (c.kind === 'verse') seen.add(c.refs.join()); else expect(DAILY_DUAS).toContain(c.dua); }
    expect([...seen].sort()).toEqual(IFTAR_VERSES.map((v) => v.join()).sort());
  });

  it('alle Verse gibt es im mitgelieferten Text, ganz und kurz genug für eine Mitteilung', () => {
    for (const v of IFTAR_VERSES) expect(v.map((r) => verseText(r)!).join(' ').split(' ').length).toBeLessThanOrEqual(20);
  });

  it('Übersetzung folgt der App-Sprache; Arabisch ohne Übersetzung', () => {
    expect(iftarTranslationId('de', '208')).toBe('208');
    expect(iftarTranslationId('de', '77')).toBe('27');
    expect(iftarTranslationId('tr', '27')).toBe('77');
    expect(iftarTranslationId('tr', '52')).toBe('52');
    expect(iftarTranslationId('ar', '27')).toBeNull();
  });

  it('Mitteilung: ganzer Vers mit Quelle; ohne Übersetzung der arabische Wortlaut, nie leer', () => {
    const verse = { kind: 'verse' as const, refs: ['2:186'] };
    expect(iftarRefs(verse)).toEqual(['2:186', '2:185', '2:187']);
    const de = iftarMessage(verse, 'de', { '2:185': 'Der Monat Ramadan …', '2:186': 'Und wenn dich Meine Diener nach Mir fragen, so bin Ich nahe<sup foot_note=1>1</sup>.', '2:187': 'Erlaubt ist euch …' });
    expect(de.title).toBe('Iftar: Vers aus dem Koran');
    expect(de.body).toBe('Und wenn dich Meine Diener nach Mir fragen, so bin Ich nahe.\n— Sure 2 (Al-Baqarah), Vers 186');
    const offline = iftarMessage(verse, 'de', null);
    expect(offline.body.startsWith(verseText('2:186')!)).toBe(true);
    setLang('ar');
    const ar = iftarMessage(verse, 'ar', null);
    expect(ar.title).toBe('الإفطار: آية من القرآن');
    expect(ar.body).toContain(verseText('2:186')!);
    setLang('tr');
    expect(iftarMessage(verse, 'tr', { '2:186': 'Kullarım beni sana sorarlarsa …' }).title).toBe('İftar: Kur’an’dan bir ayet');
  });

  it('fasst eine Übersetzung den Vers mit dem Nachbarvers zusammen (Diyanet 2:183–184), bleibt es beim Arabischen', () => {
    const merged = 'Ey İnananlar! Oruç … farz kılındı. İçinizden hasta olan …';
    expect(verseTranslation(['2:183'], { '2:182': 'x', '2:183': merged, '2:184': merged })).toBeNull();
    expect(verseTranslation(['2:183'], { '2:182': 'x', '2:183': 'Ey iman edenler!', '2:184': 'Sayılı günlerdedir.' })).toBe('Ey iman edenler!');
    expect(iftarMessage({ kind: 'verse', refs: ['2:183'] }, 'tr', { '2:183': merged, '2:184': merged }).body.startsWith(verseText('2:183')!)).toBe(true);
  });

  it('94:5–6 als ein Satz über zwei Verse, mit Versbereich als Quelle', () => {
    const c = { kind: 'verse' as const, refs: ['94:5', '94:6'] };
    expect(iftarRefs(c)).toEqual(['94:5', '94:6', '94:4', '94:7']);
    const m = iftarMessage(c, 'de', { '94:4': 'a', '94:5': 'Also gewiß, mit der Erschwernis ist Erleichterung,', '94:6': 'gewiß, mit der Erschwernis ist Erleichterung.', '94:7': 'b' });
    expect(m.body).toBe('Also gewiß, mit der Erschwernis ist Erleichterung, gewiß, mit der Erschwernis ist Erleichterung.\n— Sure 94 (Ash-Sharh), Verse 5–6');
  });

  it('Bittgebet: zugeschnittene Übersetzung, sonst arabischer Wortlaut', () => {
    const dua = DAILY_DUAS.find((d) => d.id === 'dunya')!;
    const c = { kind: 'dua' as const, dua };
    expect(iftarRefs(c)).toEqual(['2:201']);
    const m = iftarMessage(c, 'de', { '2:201': 'Und unter ihnen gibt es manche, die sagen: „Unser Herr, gib uns im Diesseits Gutes und im Jenseits Gutes, und bewahre uns vor der Strafe des (Höllen)feuers.“' });
    expect(m.body.startsWith('Unser Herr, gib uns im Diesseits Gutes')).toBe(true);
    expect(m.body).toContain('— Das Gute in dieser Welt und im Jenseits, Sure 2 (Al-Baqarah), Vers 201');
  });

  it('Einstellung: Standard aus, unbekannte Werte fallen auf aus zurück', () => {
    expect(parseSettings(null).iftar).toBe('off');
    expect(parseSettings(JSON.stringify({ iftar: 'vibrate' })).iftar).toBe('vibrate');
    expect(parseSettings(JSON.stringify({ iftar: 'adhan' })).iftar).toBe('off');
  });
});
