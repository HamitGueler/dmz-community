/** Koran: arabischer Text (Uthmani) aus `assets/data/quran-ar.json`; Quelle und Lizenz siehe `quranCredits` und README, Abschnitt 14. */
export type Surah = { n: number; ar: string; tr: string; t: 'meccan' | 'medinan'; v: string[] };

/**
 * Der Text nutzt für das „offene“ Tanwin die Zeichen der KFGQPC-Kodierung (U+0657, U+065E, U+0656). Amiri Quran kennt U+065E nicht
 * (Kästchen) und zeichnet die anderen beiden als andere Zeichen. Alle unsere Schriften haben dafür die Unicode-Zeichen U+08F0–U+08F2;
 * auf die wird beim Laden umgestellt. Wortgrenzen und Wortzahl bleiben gleich.
 */
const OPEN_TANWIN: Record<string, string> = { '\u0657': '\u08F0', '\u065E': '\u08F1', '\u0656': '\u08F2' };
export const normalizeTanwin = (t: string): string => t.replace(/[\u0657\u065E\u0656]/g, (c) => OPEN_TANWIN[c]);

// eslint-disable-next-line @typescript-eslint/no-require-imports
const RAW: Surah[] = require('../../assets/data/quran-ar.json');
export const SURAHS: Surah[] = RAW.map((s) => ({ ...s, v: s.v.map(normalizeTanwin) }));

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

/** Vokal- und Lesezeichen (ohne Grundbuchstaben), für Vergleiche des reinen Schriftbilds. */
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08F0-\u08F2]/g;

/**
 * Ist das Wort der Gottesname (Lafzatullah)? „ٱللَّه“, auch mit vorangestelltem و/ف und ب/ت/ل („بِٱللَّهِ“, „وَلِلَّهِ“, „تَٱللَّهِ“)
 * sowie „ٱللَّهُمَّ“. Nicht: „ٱللَّهْو“ (Spiel), „إِلَٰه“ (Gott), „ٱللَّٰت“.
 */
export function isLafzAllah(word: string): boolean {
  const b = word.replace(MARKS, '').replace(/\u0671/g, '\u0627');
  return /^[وف]?[بتل]?(?:الله|لله)م?$/.test(b);
}
