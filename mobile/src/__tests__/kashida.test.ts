import { isLafzAllah, SURAHS } from '../domain/quran';
import { kashidaCounts, MAX_PER_WORD, stretchPoint, stretchWord, TATWEEL } from '../domain/kashida';

/** Dehnung im Blocksatz der Seitenansicht (README, Abschnitt 14). */
describe('Kaschida', () => {
  it('dehnt zwischen zwei verbundenen Buchstaben, Text bleibt sonst gleich', () => {
    expect(stretchWord('كَتَبَ', 2)).toBe('كَتَ' + TATWEEL + TATWEEL + 'بَ');
    expect(stretchWord('دار', 1)).toBe('دار'); // د und ا verbinden nicht nach links
    expect(stretchPoint('وَرۡدَ')).toBe(-1);
    expect(stretchWord('فَلَا', 1)).toBe('فَـلَا'); // nicht in Lam-Alif
  });

  it('für jedes Wort des Korans: nur Dehnungszeichen kommen hinzu, nie nach nicht verbindenden Buchstaben', () => {
    const bad: string[] = [];
    for (const s of SURAHS) for (const v of s.v) for (const w of v.split(' ')) {
      const st = stretchWord(w, 2);
      if (st.split(TATWEEL).join('') !== w.split(TATWEEL).join('')) bad.push(w);
      const p = stretchPoint(w);
      if (p >= 0) {
        const before = w.slice(0, p).replace(/[ؐ-ًؚ-ٰٟۖ-ࣰۭ-ࣲ]/g, '');
        if ('اأإآٱدذرزوؤةء'.includes(before[before.length - 1])) bad.push(w);
      }
    }
    expect(bad).toEqual([]);
  });

  it('verteilt auf lange Wörter, höchstens drei je Wort, Lafzatullah nie', () => {
    const words = ['وَٱلۡمَسۡكَنَةُ', 'ٱللَّهِ', 'مِن', 'يَكۡفُرُونَ'].map((text) => ({ text, stretchable: !isLafzAllah(text) }));
    const c = kashidaCounts(words, 0.185 * 10, 0.185);
    expect(c[1]).toBe(0);
    expect(c[2]).toBe(0);
    expect(Math.max(...c)).toBeLessThanOrEqual(MAX_PER_WORD);
    expect(c.reduce((a, b) => a + b, 0)).toBe(6);
    expect(kashidaCounts(words, 0.1, 0.185)).toEqual([0, 0, 0, 0]);
  });
});
