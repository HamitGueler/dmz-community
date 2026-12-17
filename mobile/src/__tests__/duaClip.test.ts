import { clipFor, LEAD_MS, parseSegments, wordAt } from '../domain/duaClip';

// Zeitmarken von Quran.com für 2:201 (Mishari al-Afasy), gekürzt: [Index, Wort, Beginn, Ende]
const RAW_2_201 = [[0, 1, 30, 1710], [1, 2, 1720, 2530], [2, 3, 2540, 3290], [3, 4, 3300, 3890], [4, 5, 3900, 6320], [5, 6, 6330, 6550], [6, 7, 6560, 7420],
  [7, 8, 7430, 8330], [8, 9, 8340, 9270], [9, 10, 9280, 10300], [10, 11, 10310, 11140], [11, 12, 11150, 12490], [12, 13, 12500, 13370], [13, 14, 13380, 15630]];

describe('Audio-Zuschnitt der Bittgebete', () => {
  const words = parseSegments(RAW_2_201);
  it('Rabbana atina (2:201 ab Wort 4) beginnt bei „Rabbana“, nicht beim Erzähltext davor', () => {
    expect(clipFor(words, 14, 4)).toEqual({ start: 3300 - LEAD_MS, end: null, exact: true });
  });
  it('Ende mitten im Vers: stoppt nach dem letzten Wort der Bitte', () => {
    expect(clipFor(words, 14, 1, 7)).toEqual({ start: 0, end: 7420, exact: true });
  });
  it('ganzer Vers braucht keine Zeitmarken', () => expect(clipFor([], 14)).toEqual({ start: 0, end: null, exact: true }));
  it('passen die Zeitmarken nicht zum Text (andere Wortzahl), läuft ehrlich der ganze Vers', () => {
    expect(clipFor(words, 15, 4)).toEqual({ start: 0, end: null, exact: false });
    expect(clipFor([], 14, 4)).toEqual({ start: 0, end: null, exact: false });
  });
  it('Zeitmarken als Zeichenketten (manche Rezitatoren) und kaputte Einträge', () => {
    expect(parseSegments([['0', '1', '230', '1390'], ['x'], null, [1, 2, 5, 3]])).toEqual([{ pos: 1, start: 230, end: 1390 }]);
    expect(parseSegments('kaputt')).toEqual([]);
  });
  it('wiederholt der Rezitator ein Wort, zählt der erste Beginn und das letzte Ende', () => {
    const rep = parseSegments([[0, 1, 0, 500], [1, 2, 500, 900], [2, 1, 900, 1400], [3, 2, 1400, 2000], [4, 3, 2000, 2500]]);
    expect(clipFor(rep, 3, 2, 2)).toEqual({ start: 500 - LEAD_MS, end: 2000, exact: true });
  });
  it('mitlaufendes Wort', () => {
    expect(wordAt(words, 3500)).toBe(4);
    expect(wordAt(words, 3295)).toBeNull();
    expect(wordAt(words, 20000)).toBeNull();
  });
});
