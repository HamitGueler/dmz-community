/** Koran: arabischer Text (Uthmani) aus `assets/data/quran-ar.json`; Quelle und Lizenz siehe `quranCredits` und README, Abschnitt 14. */
export type Surah = { n: number; ar: string; tr: string; t: 'meccan' | 'medinan'; v: string[] };

// eslint-disable-next-line @typescript-eslint/no-require-imports
export const SURAHS: Surah[] = require('../../assets/data/quran-ar.json');

export const quranCredits =
  'Arabischer Text (Uthmani) aus dem Projekt „Quran JSON“ (Risan Bagja Pradana), Quelle: The Noble Qur’an Encyclopedia (quranenc.com), Lizenz CC BY-SA 4.0. Umschrift der Suren­namen nach Tanzil.net.';

/** „2:255“ → { surah: 2, ayah: 255 }; null bei ungültigem Verweis. */
export function parseRef(ref: string): { surah: number; ayah: number } | null {
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(ref);
  if (!m) return null;
  const surah = Number(m[1]); const ayah = Number(m[2]);
  const s = SURAHS[surah - 1];
  return s && ayah >= 1 && ayah <= s.v.length ? { surah, ayah } : null;
}

export function verseText(ref: string): string | null {
  const r = parseRef(ref);
  return r ? SURAHS[r.surah - 1].v[r.ayah - 1] : null;
}

export const surahName = (n: number): string => SURAHS[n - 1]?.tr ?? '';
