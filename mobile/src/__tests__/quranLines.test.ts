import { isLafzAllah, SURAHS } from '../domain/quran';
import { baseWidthEm, lineCount, lineWidthEm, pageLines } from '../domain/quranLines';
import { PAGE_COUNT, versesOnPage } from '../domain/quranPages';
import { QURAN_FONTS } from '../domain/quranSettings';

/** Prüfung aller 604 Mushaf-Seiten (README, Abschnitt 14). */
describe('Mushaf-Zeilen, alle 604 Seiten', () => {
  const pages = Array.from({ length: PAGE_COUNT }, (_, i) => i + 1);

  it('jede Seite hat 15 Zeilen (Seite 1 und 2: je 8)', () => {
    const odd = pages.filter((p) => lineCount(p) !== (p <= 2 ? 8 : 15));
    expect(odd).toEqual([]);
  });

  it('jedes Wort jedes Verses steht genau einmal, in Lesereihenfolge, mit genau einer Versendmarke', () => {
    const seen = new Map<string, { words: number; ends: number }>();
    let order = 0; const problems: string[] = [];
    for (const p of pages) {
      const onPage = new Set(versesOnPage(p).map((v) => v.key));
      for (const line of pageLines(p)) {
        if (line.kind !== 'text') continue;
        for (const w of line.words) {
          if (!onPage.has(w.key)) problems.push(`${p}: ${w.key} gehört nicht auf diese Seite`);
          const e = seen.get(w.key) ?? { words: 0, ends: 0 };
          if ('end' in w) e.ends++;
          else {
            const expected = SURAHS[w.surah - 1].v[w.ayah - 1].split(' ').filter(Boolean)[e.words];
            if (w.text !== expected) problems.push(`${p}: ${w.key} Wort ${e.words + 1} falsch`);
            if (e.ends) problems.push(`${p}: ${w.key} Wort nach der Endmarke`);
            e.words++;
          }
          seen.set(w.key, e);
        }
      }
      order++;
    }
    for (const s of SURAHS) s.v.forEach((v, i) => {
      const e = seen.get(`${s.n}:${i + 1}`);
      const n = v.split(' ').filter(Boolean).length;
      if (!e || e.words !== n || e.ends !== 1) problems.push(`${s.n}:${i + 1} ${e?.words ?? 0}/${n} Wörter, ${e?.ends ?? 0} Endmarken`);
    });
    expect(order).toBe(604);
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('keine Zeile beginnt mit einer Versnummer (wie im gedruckten Mushaf)', () => {
    const bad: string[] = [];
    for (const p of pages) pageLines(p).forEach((l, i) => { if (l.kind === 'text' && l.words[0] && 'end' in l.words[0]) bad.push(`${p}:${i + 1}`); });
    expect(bad).toEqual([]);
  });

  it('Surenkopf vor jeder Sure, Bismillah vor jeder außer 1 und 9', () => {
    const heads: number[] = []; const bism: number[] = [];
    for (const p of pages) for (const l of pageLines(p)) { if (l.kind === 'header') heads.push(l.surah); if (l.kind === 'bismillah') bism.push(l.surah); }
    expect(heads).toEqual(SURAHS.map((s) => s.n));
    expect(bism).toEqual(SURAHS.map((s) => s.n).filter((n) => n !== 1 && n !== 9));
  });

  it('gemeinsame Schriftgröße: jede Zeile passt mit höchstens 25 % Verkleinerung, 90 % ganz ohne', () => {
    for (const f of QURAN_FONTS) {
      const base = baseWidthEm(f.value);
      let fit = 0, total = 0; let worst = 1;
      for (const p of pages.slice(2)) for (let i = 0; i < lineCount(p); i++) {
        const w = lineWidthEm(p, i, f.value);
        if (!w) continue;
        total++; if (w <= base) fit++; worst = Math.min(worst, base / w);
      }
      expect(fit / total).toBeGreaterThanOrEqual(0.9);
      expect(worst).toBeGreaterThan(0.75);
    }
  });
});

describe('Lafzatullah', () => {
  it('erkennt den Gottesnamen mit Vorsilben', () => {
    for (const w of ['ٱللَّهِ', 'ٱللَّهُ', 'بِٱللَّهِ', 'وَٱللَّهُ', 'لِلَّهِ', 'وَلِلَّهِ', 'فَلِلَّهِ', 'تَٱللَّهِ', 'ٱللَّهُمَّ', 'ٱللَّهِۚ']) expect(isLafzAllah(w)).toBe(true);
  });
  it('verwechselt nicht ähnliche Wörter', () => {
    for (const w of ['ٱللَّهْوِ', 'إِلَٰهَ', 'لَهُۥ', 'لَهُمْ', 'ٱلَّذِينَ', 'ٱللَّٰتَ']) expect(isLafzAllah(w)).toBe(false);
  });
  it('kommt im Koran rund 2 700-mal vor', () => {
    const n = SURAHS.reduce((a, s) => a + s.v.reduce((b, v) => b + v.split(' ').filter(isLafzAllah).length, 0), 0);
    expect(n).toBeGreaterThan(2600);
    expect(n).toBeLessThan(2800);
  });

  it('Wortnummern je Vers laufen lückenlos ab 1 (für die mitlaufende Wortmarkierung)', () => {
    const bad: string[] = [];
    const seen = new Map<string, number[]>();
    for (let p = 1; p <= PAGE_COUNT; p++) for (const l of pageLines(p)) if (l.kind === 'text') for (const w of l.words) if (!('end' in w)) {
      const a = seen.get(w.key) ?? []; a.push(w.pos); seen.set(w.key, a);
      if (SURAHS[w.surah - 1].v[w.ayah - 1].split(' ')[w.pos - 1] !== w.text) bad.push(w.key);
    }
    for (const [k, a] of seen) if (a.some((n, i) => n !== i + 1)) bad.push(k);
    expect(bad).toEqual([]);
    expect(seen.size).toBe(6236);
  });
});
