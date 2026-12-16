import type { QuranFont } from './quranSettings';
import { SURAHS } from './quran';

/**
 * Zeilen des 15-zeiligen Medina-Mushaf (604 Seiten). Zeilenzuordnung aus der Quran.com-Schnittstelle
 * (v4, `line_v1`, King-Fahd-Druck 1405 H), Wörter aus unserem gebündelten Text. Erzeugt von
 * `scripts/build-quran-lines.mjs` (README, Abschnitt 14).
 *
 * Breiten in em je Zeile und Schrift (inkl. Wortabstände und 1 em je Versmarke), aus `scripts/build-quran-line-widths.mjs`.
 * Zeilenhöhe nach hhea (Ober-/Unterlänge in em): Amiri Quran 1,815/0,634; Amiri 1,124/0,634;
 * Scheherazade New 1,343/0,697; Noto Naskh Arabic 1,069/0,634.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LINES: RawLine[][] = require('../../assets/data/quran-lines.json');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const WIDTHS: Record<QuranFont, number[][]> = require('../../assets/data/quran-line-widths.json');

type Segment = [number, number, number, number, 0 | 1];
type RawLine = string | (Segment | 0)[];

export type LineWord = { key: string; surah: number; ayah: number; text: string; /** Wortnummer im Vers, ab 1 */ pos: number } | { key: string; surah: number; ayah: number; end: true; n: number };
export type MushafLine = { kind: 'header'; surah: number } | { kind: 'bismillah'; surah: number } | { kind: 'text'; words: LineWord[]; short: boolean };

const clamp = (p: number) => Math.min(LINES.length, Math.max(1, Math.round(p) || 1));

// Wörter je Vers, nur bei Bedarf aufgeteilt
const split = new Map<string, string[]>();
const wordsOf = (s: number, a: number, key: string): string[] => {
  let w = split.get(key);
  if (!w) { w = SURAHS[s - 1].v[a - 1].split(' ').filter(Boolean); split.set(key, w); }
  return w;
};

const memo = new Map<number, MushafLine[]>();

/** Zeilen einer Seite in Lesereihenfolge. Bismillah gehört zur nächsten Sure (steht ggf. auf der Folgeseite). */
export function pageLines(page: number): MushafLine[] {
  const p = clamp(page);
  const hit = memo.get(p);
  if (hit) return hit;
  const raw = LINES[p - 1];
  const out: MushafLine[] = raw.map((line, i) => {
    if (typeof line === 'string') {
      if (line[0] === 'h') return { kind: 'header', surah: Number(line.slice(1)) };
      // Sure der Bismillah: aus dem nächsten Textsegment, sonst aus dem Kopf davor
      return { kind: 'bismillah', surah: bismillahSurah(raw, i, p) };
    }
    const short = line[0] === 0;
    const words: LineWord[] = [];
    for (const seg of line) {
      if (seg === 0) continue;
      const [surah, ayah, from, to, ends] = seg;
      const key = `${surah}:${ayah}`;
      const ws = wordsOf(surah, ayah, key);
      for (let w = from; w <= to; w++) words.push({ key, surah, ayah, text: ws[w], pos: w + 1 });
      if (ends) words.push({ key, surah, ayah, end: true, n: ayah });
    }
    return { kind: 'text', words, short };
  });
  memo.set(p, out);
  return out;
}

function bismillahSurah(raw: RawLine[], i: number, p: number): number {
  for (let j = i + 1; j < raw.length; j++) { const l = raw[j]; if (typeof l !== 'string') { const s = l.find((x): x is Segment => x !== 0); if (s) return s[0]; } }
  for (let j = i - 1; j >= 0; j--) { const l = raw[j]; if (typeof l === 'string' && l[0] === 'h') return Number(l.slice(1)); }
  // Kopf steht unten auf der Vorseite (z. B. Seite 77)
  const prev = p > 1 ? LINES[p - 2] : [];
  const last = prev[prev.length - 1];
  return typeof last === 'string' && last[0] === 'h' ? Number(last.slice(1)) : 1;
}

const widthsOf = (font: QuranFont): number[][] => WIDTHS[font] ?? WIDTHS.amiriQuran;

/** Breite einer Zeile (Index ab 0) in em; 0 für Surenkopf und Bismillah. */
export function lineWidthEm(page: number, line: number, font: QuranFont): number {
  return widthsOf(font)[clamp(page) - 1]?.[line] ?? 0;
}

/** Breiteste Textzeile der Seite in em für die Schrift. */
export function pageWidthEm(page: number, font: QuranFont): number {
  return Math.max(...widthsOf(font)[clamp(page) - 1]);
}

/** Anteil der Textzeilen (Seite 3–604), die bei der gemeinsamen Schriftgröße ohne Verkleinerung passen. */
export const FIT_SHARE = 0.9;
const baseMemo = new Map<QuranFont, number>();
/**
 * Bezugsbreite für die gemeinsame Schriftgröße aller Seiten: 90 % der Textzeilen passen in voller Größe,
 * die übrigen (meist nur wenig breiteren) Zeilen werden einzeln etwas kleiner gesetzt.
 */
export function baseWidthEm(font: QuranFont): number {
  const hit = baseMemo.get(font);
  if (hit) return hit;
  const all = widthsOf(font).slice(2).flat().filter((w) => w > 0).sort((a, b) => a - b);
  const v = all[Math.min(all.length - 1, Math.floor(all.length * FIT_SHARE))];
  baseMemo.set(font, v);
  return v;
}

/** Anzahl der Zeilen (15, außer Seite 1 und 2 mit je 8). */
export function lineCount(page: number): number {
  return LINES[clamp(page) - 1].length;
}
