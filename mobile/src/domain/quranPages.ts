import { SURAHS, parseRef } from './quran';

/** Seiteneinteilung des Medina-Mushaf (604 Seiten): erste Verse je Seite, Quelle Quran.com-Schnittstelle (v4, `verses/by_page`). */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const FIRST: string[] = require('../../assets/data/quran-pages.json');
export const PAGE_COUNT = FIRST.length;

export type Ayah = { surah: number; ayah: number; key: string };
const toAyah = (surah: number, ayah: number): Ayah => ({ surah, ayah, key: `${surah}:${ayah}` });
const startOf = (page: number): Ayah => { const r = parseRef(FIRST[page - 1]); if (!r) throw new Error(`Seite ${page} unbekannt`); return toAyah(r.surah, r.ayah); };
const before = (a: Ayah, b: Ayah) => a.surah < b.surah || (a.surah === b.surah && a.ayah < b.ayah);

export const clampPage = (p: number): number => Math.min(PAGE_COUNT, Math.max(1, Math.round(p) || 1));

/** Alle Verse einer Seite in Lesereihenfolge. */
export function versesOnPage(page: number): Ayah[] {
  const p = clampPage(page);
  const first = startOf(p);
  const next = p < PAGE_COUNT ? startOf(p + 1) : null;
  const out: Ayah[] = [];
  let cur = first;
  for (;;) {
    if (next && !before(cur, next)) break;
    out.push(cur);
    const s = SURAHS[cur.surah - 1];
    if (cur.ayah < s.v.length) cur = toAyah(cur.surah, cur.ayah + 1);
    else if (cur.surah < 114) cur = toAyah(cur.surah + 1, 1);
    else break;
  }
  return out;
}

/** Seite, auf der ein Vers steht. */
export function pageOf(surah: number, ayah: number): number {
  const target = toAyah(surah, ayah);
  let lo = 1, hi = PAGE_COUNT;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (before(target, startOf(mid))) hi = mid - 1; else lo = mid;
  }
  return lo;
}

/** Arabisch-indische Ziffern für die Versnummer. */
export const arabicDigits = (n: number): string => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
