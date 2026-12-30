import type { Lang } from '../i18n/lang';
import { iftarTranslationId, verseTranslation } from './iftar';
import { parseRef, verseText } from './quran';

/**
 * Vers zu einem besonderen Tag (README, Abschnitt 17): immer der ganze Vers, Arabisch aus der App, Übersetzung von Quran.com.
 * Welche Übersetzung: die gewählte der Leseeinstellungen, wenn sie zur App-Sprache passt, sonst Bubenheim/Elyas oder Diyanet.
 * Fasst eine Übersetzung den Vers mit dem Nachbarvers zusammen (Diyanet bei 2:183–184), wird eine zweite derselben Sprache versucht.
 */
export const FALLBACK_TRANSLATION: Record<'de' | 'tr', string> = { de: '208', tr: '52' };

/** Übersetzungen, die nacheinander versucht werden (leer auf Arabisch: dort steht der Koran-Wortlaut selbst). */
export function verseTranslationIds(appLang: Lang, chosen: string): string[] {
  const first = iftarTranslationId(appLang, chosen);
  if (!first) return [];
  const second = FALLBACK_TRANSLATION[appLang === 'tr' ? 'tr' : 'de'];
  return first === second ? [first] : [first, second];
}

/** Schlüssel, deren Übersetzung gebraucht wird: der Vers und seine Nachbarn (um zusammengefasste Übersetzungen zu erkennen). */
export function verseKeysWithNeighbours(ref: string): string[] {
  const r = parseRef(ref);
  if (!r) return [];
  return [r.ayah - 1, r.ayah, r.ayah + 1].map((a) => `${r.surah}:${a}`).filter((k) => verseText(k));
}

/** Ganze Übersetzung eines Verses oder null (fehlt, oder mit dem Nachbarvers zusammengefasst). */
export const wholeVerseTranslation = (ref: string, byVerse: Record<string, string>): string | null => verseTranslation([ref], byVerse);

/** Längere Verse stehen in der Erinnerungszeile nur als Quelle; ganz zu lesen sind sie auf der Detailseite (nie abgeschnitten). */
export const SHORT_VERSE_CHARS = 220;
export const fitsRow = (text: string | null) => !!text && text.length <= SHORT_VERSE_CHARS;
