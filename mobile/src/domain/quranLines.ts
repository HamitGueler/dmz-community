import type { QuranFont } from './quranSettings';
import { SURAHS } from './quran';

/**
 * Zeilen des 15-zeiligen Medina-Mushaf (604 Seiten). Zeilenzuordnung aus der Quran.com-Schnittstelle
 * (v4, `line_v1`, King-Fahd-Druck 1405 H), Wörter aus unserem gebündelten Text. Erzeugt von
 * `scripts/build-quran-lines.mjs` (README, Abschnitt 14).
 *
 * Breiten in em (breiteste Textzeile je Seite, inkl. Wortabstände und 1 em je Versmarke).
 * Zeilenhöhe nach hhea (Ober-/Unterlänge in em): Amiri Quran 1,815/0,634; Amiri 1,124/0,634;
 * Scheherazade New 1,343/0,697; Noto Naskh Arabic 1,069/0,634.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LINES: RawLine[][] = require('../../assets/data/quran-lines.json');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const WIDTHS: Record<QuranFont, number[]> = require('../../assets/data/quran-line-widths.json');

type Segment = [number, number, number, number, 0 | 1];
type RawLine = string | (Segment | 0)[];

export type LineWord = { key: string; surah: number; ayah: number; text: string } | { key: string; surah: number; ayah: number; end: true; n: number };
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
      for (let w = from; w <= to; w++) words.push({ key, surah, ayah, text: ws[w] });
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

/** Breiteste Textzeile der Seite in em für die Schrift (Seitengröße so wählen, dass sie passt). */
export function pageWidthEm(page: number, font: QuranFont): number {
  const arr = WIDTHS[font] ?? WIDTHS.amiriQuran;
  return arr[clamp(page) - 1];
}

/** Anzahl der Zeilen (15, außer Seite 1 und 2 mit je 8). */
export function lineCount(page: number): number {
  return LINES[clamp(page) - 1].length;
}
