import { parseRef, quranComUrl, QURAN_DUAS, SURAHS, verseText } from '../domain/quran';

describe('Koran-Datensatz', () => {
  it('enthält 114 Suren und 6236 Verse in der bekannten Verteilung', () => {
    expect(SURAHS).toHaveLength(114);
    expect(SURAHS.reduce((n, s) => n + s.v.length, 0)).toBe(6236);
    expect(SURAHS[0].v).toHaveLength(7);      // al-Fatiha
    expect(SURAHS[1].v).toHaveLength(286);    // al-Baqara
    expect(SURAHS[113].v).toHaveLength(6);    // an-Nas
    expect(SURAHS.every((s, i) => s.n === i + 1 && s.ar.length > 0 && s.v.every((t) => t.length > 0))).toBe(true);
  });
  it('findet Verse über „Sure:Vers“', () => {
    expect(verseText('1:1')).toContain('بِسۡمِ');
    expect(verseText('112:1')).toContain('قُلۡ');
    expect(parseRef('2:287')).toBeNull();   // al-Baqara hat nur 286 Verse
    expect(parseRef('115:1')).toBeNull();
    expect(parseRef('abc')).toBeNull();
  });
  it('alle Verweise der Bittgebete gibt es', () => {
    for (const d of QURAN_DUAS) for (const r of d.refs) expect(verseText(r)).not.toBeNull();
  });
  it('baut quran.com-Links', () => {
    expect(quranComUrl(2, 255)).toBe('https://quran.com/2:255');
    expect(quranComUrl(36)).toBe('https://quran.com/36');
  });
});
