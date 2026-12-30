import { autoFormatDate, autoFormatTime, classifyPastedUrl, detailsSummary, hostLabel, insertSnippet, mediaSummary, quickDates, recentPlaces } from '../domain/editorForm';
import { parseDateInput, parseTimeInput } from '../domain/time';

describe('Formularhilfen der Verwaltung', () => {
  it('setzt beim Datum die Punkte selbst', () => {
    expect(autoFormatDate('19')).toBe('19');
    expect(autoFormatDate('191')).toBe('19.1');
    expect(autoFormatDate('1912')).toBe('19.12');
    expect(autoFormatDate('19122026')).toBe('19.12.2026');
    expect(autoFormatDate('191220261')).toBe('19.12.2026');
    expect(autoFormatDate('19.')).toBe('19.');
    expect(autoFormatDate('19.12.')).toBe('19.12.');
    expect(autoFormatDate('19.122')).toBe('19.12.2');
    expect(parseDateInput(autoFormatDate('24122026'))).toEqual([2026, 11, 24]);
  });
  it('lässt eigene Schreibweisen beim Datum stehen', () => {
    expect(autoFormatDate('1.5.2027')).toBe('1.5.2027');
    expect(autoFormatDate('morgen')).toBe('morgen');
    expect(autoFormatDate('')).toBe('');
  });
  it('setzt bei der Uhrzeit den Doppelpunkt', () => {
    expect(autoFormatTime('1930')).toBe('19:30');
    expect(autoFormatTime('193')).toBe('19:3');
    expect(autoFormatTime('930')).toBe('9:30');
    expect(autoFormatTime('19.30')).toBe('19:30');
    expect(autoFormatTime('9:05')).toBe('9:05');
    expect(autoFormatTime('19:300')).toBe('19:30');
    expect(autoFormatTime('abc')).toBe('abc');
    expect(parseTimeInput(autoFormatTime('0715'))).toEqual([7, 15]);
  });
  it('bietet Heute, Morgen und das Wochenende an', () => {
    // Mittwoch, 16.12.2026, 12:00 Berliner Zeit
    const wed = Date.UTC(2026, 11, 16, 11);
    expect(quickDates(wed)).toEqual([
      { label: 'Heute', value: '16.12.2026' }, { label: 'Morgen', value: '17.12.2026' },
      { label: 'Freitag', value: '18.12.2026' }, { label: 'Samstag', value: '19.12.2026' }, { label: 'Sonntag', value: '20.12.2026' },
    ]);
    // Donnerstag: Morgen ist Freitag, Freitag nicht doppelt
    const thu = Date.UTC(2026, 11, 17, 11);
    expect(quickDates(thu).map((d) => d.label)).toEqual(['Heute', 'Morgen', 'Samstag', 'Sonntag']);
    // Samstag: Samstag ist heute, Sonntag morgen, Freitag in sechs Tagen
    const sat = Date.UTC(2026, 11, 19, 11);
    expect(quickDates(sat)).toEqual([
      { label: 'Heute', value: '19.12.2026' }, { label: 'Morgen', value: '20.12.2026' }, { label: 'Freitag', value: '25.12.2026' },
    ]);
    // kurz vor Mitternacht in Berlin zählt schon der Berliner Tag
    expect(quickDates(Date.UTC(2026, 11, 16, 23, 30))[0].value).toBe('17.12.2026');
  });
  it('erkennt eingefügte Links und YouTube-Videos', () => {
    expect(classifyPastedUrl('https://youtu.be/dQw4w9WgXcQ')).toEqual({ kind: 'youtube', id: 'dQw4w9WgXcQ', url: 'https://youtu.be/dQw4w9WgXcQ' });
    expect(classifyPastedUrl(' https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10 ')?.kind).toBe('youtube');
    expect(classifyPastedUrl('https://www.dmzberlin.de/spende')).toEqual({ kind: 'link', url: 'https://www.dmzberlin.de/spende', title: 'dmzberlin.de' });
    expect(classifyPastedUrl('dmzberlin.de/spende')).toEqual({ kind: 'link', url: 'https://dmzberlin.de/spende', title: 'dmzberlin.de' });
    expect(classifyPastedUrl('youtube.com/shorts/dQw4w9WgXcQ')?.kind).toBe('youtube');
    expect(classifyPastedUrl('Hallo Welt')).toBeNull();
    expect(classifyPastedUrl('dQw4w9WgXcQ')).toBeNull(); // nackte ID ist kein Link
    expect(classifyPastedUrl('')).toBeNull();
    expect(classifyPastedUrl('javascript:alert(1)')).toBeNull();
    expect(hostLabel('https://WWW.Example.org/a?b')).toBe('example.org');
  });
  it('fasst eingeklappte Abschnitte zusammen', () => {
    expect(mediaSummary({ imageId: null, links: [], youtube: '' })).toBe('Noch nichts hinzugefügt');
    expect(mediaSummary({ imageId: 'x', links: [{ url: 'https://a.de' }, { url: '' }], youtube: 'https://youtu.be/dQw4w9WgXcQ' })).toBe('Bild · 1 Link · Video');
    expect(mediaSummary({ imageId: null, links: [{ url: 'https://a.de' }, { url: 'https://b.de' }], youtube: '' })).toBe('2 Links');
    expect(detailsSummary('  ')).toBe('Leer');
    expect(detailsSummary('Ein')).toBe('1 Wort');
    expect(detailsSummary('## Ablauf\n- Essen')).toBe('4 Wörter');
  });
  it('setzt Markdown an der Cursorstelle ein', () => {
    expect(insertSnippet('Hallo Welt', { start: 6, end: 10 }, { before: '**', after: '**', placeholder: 'Text' }))
      .toEqual({ text: 'Hallo **Welt**', cursor: { start: 8, end: 12 } });
    expect(insertSnippet('Hallo', { start: 5, end: 5 }, { before: '**', after: '**', placeholder: 'Text' }))
      .toEqual({ text: 'Hallo**Text**', cursor: { start: 7, end: 11 } });
    expect(insertSnippet('Hallo', { start: 5, end: 5 }, { before: '## ', line: true, placeholder: 'Überschrift' }))
      .toEqual({ text: 'Hallo\n## Überschrift', cursor: { start: 9, end: 20 } });
    expect(insertSnippet('', { start: 0, end: 0 }, { before: '- ', line: true }).text).toBe('- ');
    expect(insertSnippet('Wir sprechen', { start: 0, end: 0 }, { before: '## ', line: true, placeholder: 'Überschrift' }))
      .toEqual({ text: '## Überschrift\nWir sprechen', cursor: { start: 3, end: 14 } });
    expect(insertSnippet('abc', { start: 99, end: 99 }, { before: 'x' }).text).toBe('abcx');
  });
});

describe('Orte als Schnellwahl', () => {
  it('nimmt die Orte der letzten Termine ohne Doppelte', () => {
    const posts = [
      { kind: 'event', place: 'Großer Saal', publishedAt: '2026-12-01T10:00:00Z' },
      { kind: 'news', place: 'Ignoriert', publishedAt: '2026-12-10T10:00:00Z' },
      { kind: 'event', place: 'Gebetsraum', publishedAt: '2026-12-09T10:00:00Z' },
      { kind: 'event', place: 'großer saal ', publishedAt: '2026-12-08T10:00:00Z' },
      { kind: 'event', place: null, publishedAt: '2026-12-11T10:00:00Z' },
      { kind: 'event', place: 'Küche', publishedAt: '2026-11-01T10:00:00Z' },
      { kind: 'event', place: 'Hof', publishedAt: '2026-10-01T10:00:00Z' },
    ];
    expect(recentPlaces(posts)).toEqual(['Gebetsraum', 'großer saal', 'Küche']);
    expect(recentPlaces([])).toEqual([]);
  });
});
