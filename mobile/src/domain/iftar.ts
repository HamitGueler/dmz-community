import type { Lang as AppLang } from '../i18n/lang';
import { tr } from '../i18n/lang';
import { cleanTranslation, DAILY_DUAS, Dua, duaOfDay, duaTranslation, segmentArabic } from './duas';
import { hijriOf } from './hijri';
import { parseRef, SURAHS, verseText } from './quran';
import { translationInfo } from './quranSettings';
import { specialDaysBetween } from './specialDays';

/**
 * Iftar-Erinnerung an Fastentagen (README, Abschnitt 19): zur Maghrib-Zeit eine Mitteilung mit einem Bittgebet oder einem Vers.
 * Nur Inhalte aus dem Koran: Bittgebete aus `duas.ts` (exakt zugeschnitten), Verse immer ganz. Kein selbst getippter Text.
 */

/**
 * Ganze Verse für die Iftar-Mitteilung: Fasten, Bittgebet, Gedenken und Dank, Erleichterung, Lailat al-Qadr. Ein Eintrag ist ein Vers
 * oder mehrere aufeinanderfolgende, wenn ein Satz über die Versgrenze geht (94:5–6). Alle kurz genug für eine Mitteilung.
 */
export const IFTAR_VERSES: readonly (readonly string[])[] = [['2:183'], ['2:186'], ['2:152'], ['14:7'], ['40:60'], ['94:5', '94:6'], ['97:3']];

const p2 = (n: number) => String(n).padStart(2, '0');
const DAY_MS = 24 * 3600_000;
const dayNumber = (dateKey: string) => { const [y, m, d] = dateKey.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS); };

/**
 * Fastentage zwischen zwei Kalendertagen (`JJJJ-MM-TT`, einschließlich): alle Tage des Ramadan und alle besonderen Tage mit Art „fasten“
 * (Montag/Donnerstag, weiße Tage, Aschura, Arafat, sechs Tage Schawwal). Festtage und Taschrik sind dort schon ausgenommen.
 */
export function fastingDaysBetween(fromKey: string, toKey: string): string[] {
  const out = new Set(specialDaysBetween(fromKey, toKey).filter((d) => d.kind === 'fasten').map((d) => d.date));
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const end = new Date(ty, tm - 1, td, 12).getTime();
  for (let cur = new Date(fy, fm - 1, fd, 12); cur.getTime() <= end; cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1, 12)) {
    if (hijriOf(cur.getFullYear(), cur.getMonth() + 1, cur.getDate())?.m === 9) out.add(`${cur.getFullYear()}-${p2(cur.getMonth() + 1)}-${p2(cur.getDate())}`);
  }
  return [...out].sort();
}

export type IftarContent = { kind: 'dua'; dua: Dua } | { kind: 'verse'; refs: readonly string[] };

/**
 * Inhalt für einen Tag, für alle gleich und ohne Server: an geraden Tagen (seit 1970) das Bittgebet des Tages, an ungeraden ein Vers.
 * So wechseln sich im Ramadan Bittgebet und Vers täglich ab, ebenso Montag und Donnerstag.
 */
export function iftarContent(dateKey: string): IftarContent {
  const n = dayNumber(dateKey);
  if (n % 2 === 0) return { kind: 'dua', dua: duaOfDay(dateKey, DAILY_DUAS) };
  return { kind: 'verse', refs: IFTAR_VERSES[Math.floor(n / 2) % IFTAR_VERSES.length] };
}

const neighbour = (ref: string, delta: number): string | null => {
  const r = parseRef(ref);
  return r && verseText(`${r.surah}:${r.ayah + delta}`) ? `${r.surah}:${r.ayah + delta}` : null;
};

/**
 * Versschlüssel, deren Übersetzung für den Inhalt gebraucht wird. Bei Versen auch der Vers davor und danach: Manche Übersetzungen
 * (z. B. Diyanet bei 2:183–184) fassen Verse zusammen; dann stünde mehr als der Vers in der Mitteilung, und es bleibt beim Arabischen.
 */
export function iftarRefs(c: IftarContent): string[] {
  if (c.kind === 'dua') return Array.from(new Set(c.dua.segments.map((s) => s.ref)));
  const around = [neighbour(c.refs[0], -1), neighbour(c.refs[c.refs.length - 1], 1)].filter((r): r is string => !!r);
  return [...c.refs, ...around];
}

/** Sure, Name und Vers(e) für die Quellenangabe. */
export function iftarSource(c: IftarContent): { surah: number; name: string; from: number; to: number } {
  const refs = c.kind === 'verse' ? c.refs : c.dua.segments.map((s) => s.ref);
  const a = parseRef(refs[0])!, b = parseRef(refs[refs.length - 1])!;
  return { surah: a.surah, name: SURAHS[a.surah - 1].tr, from: a.ayah, to: b.ayah };
}

/**
 * Übersetzung für die Mitteilung nach der App-Sprache: die gewählte Übersetzung der Leseeinstellungen, wenn sie dieselbe Sprache hat,
 * sonst Bubenheim/Elyas (Deutsch) oder Diyanet (Türkisch). Arabisch: keine Übersetzung, der Koran-Wortlaut selbst.
 */
export function iftarTranslationId(appLang: AppLang, chosen: string): string | null {
  if (appLang === 'ar') return null;
  return translationInfo(chosen).lang === appLang ? chosen : appLang === 'tr' ? '77' : '27';
}

/** Übersetzung ganzer Verse oder null, wenn eine fehlt oder die Übersetzung sie mit einem Nachbarvers zusammenfasst. */
export function verseTranslation(refs: readonly string[], byVerse: Record<string, string>): string | null {
  const raw = refs.map((r) => byVerse[r] ?? '');
  if (raw.some((t) => !cleanTranslation(t))) return null;
  const outside = [neighbour(refs[0], -1), neighbour(refs[refs.length - 1], 1)].map((r) => (r ? byVerse[r] : undefined));
  if (outside.some((t) => t && raw.includes(t)) || new Set(raw).size < raw.length) return null;
  return raw.map(cleanTranslation).join(' ');
}

/**
 * Titel und Text der Mitteilung. `byVerse`: Versübersetzungen (HTML der Schnittstelle) oder null (Arabisch, oder offline beim Einplanen).
 * Ohne passende Übersetzung steht der arabische Wortlaut da, nie ein abgeschnittener oder selbst formulierter Text.
 * Android zeigt den ganzen Text beim Aufklappen (BigTextStyle in expo-notifications).
 */
export function iftarMessage(c: IftarContent, appLang: AppLang, byVerse: Record<string, string> | null): { title: string; body: string } {
  const s = iftarSource(c);
  const ref = s.from === s.to ? tr('Sure {0} ({1}), Vers {2}', s.surah, s.name, s.from) : tr('Sure {0} ({1}), Verse {2}–{3}', s.surah, s.name, s.from, s.to);
  const arabic = c.kind === 'verse' ? c.refs.map((r) => verseText(r) ?? '').join(' ') : c.dua.segments.map(segmentArabic).join(' ');
  let text = arabic;
  if (byVerse && appLang !== 'ar') {
    const lang = appLang === 'tr' ? 'tr' : 'de';
    if (c.kind === 'verse') { const t = verseTranslation(c.refs, byVerse); if (t) text = t; }
    else { const t = duaTranslation(c.dua, byVerse, lang); if (t.text && t.exact) text = t.text; }
  }
  const source = c.kind === 'dua' ? `${tr(c.dua.title)}, ${ref}` : ref;
  return { title: tr(c.kind === 'dua' ? 'Iftar: Bittgebet aus dem Koran' : 'Iftar: Vers aus dem Koran'), body: `${text}\n— ${source}` };
}
