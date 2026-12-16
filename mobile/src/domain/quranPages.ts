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

/** Erster Vers jedes Juz (Quelle: Quran.com-Schnittstelle v4, `juzs`). */
export const JUZ_START = ['1:1', '2:142', '2:253', '3:93', '4:24', '4:148', '5:82', '6:111', '7:88', '8:41', '9:93', '11:6', '12:53', '15:1', '17:1', '18:75', '21:1', '23:1', '25:21', '27:56', '29:46', '33:31', '36:28', '39:32', '41:47', '46:1', '51:31', '58:1', '67:1', '78:1'];

/** Juz (1–30), in dem ein Vers steht. */
export function juzOf(surah: number, ayah: number): number {
  const t = toAyah(surah, ayah);
  let j = 1;
  JUZ_START.forEach((k, i) => { const r = parseRef(k)!; if (!before(t, toAyah(r.surah, r.ayah))) j = i + 1; });
  return j;
}

/** Abschnitte einer Seite: Surenkopf (mit Bismillah, außer Sure 1 und 9) und zusammenhängende Versgruppen. */
export type PageBlock = { kind: 'header'; surah: number; bismillah: boolean } | { kind: 'verses'; verses: Ayah[] };
export function pageBlocks(page: number): PageBlock[] {
  const out: PageBlock[] = [];
  for (const v of versesOnPage(page)) {
    if (v.ayah === 1) out.push({ kind: 'header', surah: v.surah, bismillah: v.surah !== 1 && v.surah !== 9 });
    const last = out[out.length - 1];
    if (last && last.kind === 'verses') last.verses.push(v); else out.push({ kind: 'verses', verses: [v] });
  }
  return out;
}
