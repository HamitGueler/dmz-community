import { PAGE_COUNT, arabicDigits, pageOf, versesOnPage } from '../domain/quranPages';
import { SURAHS } from '../domain/quran';

describe('Koran-Seiten', () => {
  it('hat 604 Seiten', () => expect(PAGE_COUNT).toBe(604));
  it('Seite 1 ist al-Fatiha, Seite 2 beginnt mit al-Baqara', () => {
    expect(versesOnPage(1).map((v) => v.key)).toEqual(['1:1', '1:2', '1:3', '1:4', '1:5', '1:6', '1:7']);
    expect(versesOnPage(2)[0].key).toBe('2:1');
  });
  it('findet die Seite von bekannten Versen', () => {
    expect(pageOf(2, 255)).toBe(42); // Ayat al-Kursi
    expect(pageOf(2, 201)).toBe(31);
    expect(pageOf(114, 6)).toBe(604);
  });
  it('jeder Vers kommt genau einmal vor, lückenlos', () => {
    const seen = new Set<string>();
    let total = 0;
    for (let p = 1; p <= PAGE_COUNT; p++) for (const v of versesOnPage(p)) { expect(seen.has(v.key)).toBe(false); seen.add(v.key); total++; }
    expect(total).toBe(SURAHS.reduce((n, s) => n + s.v.length, 0));
  });
  it('Ziffern', () => expect(arabicDigits(201)).toBe('٢٠١'));
});
