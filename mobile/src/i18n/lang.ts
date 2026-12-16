import { AR } from './catalog.ar';
import { TR } from './catalog.tr';

/**
 * Sprachen der App: Deutsch (Quelltexte), Türkisch, Arabisch (rechts nach links).
 * Quelltext ist der deutsche Satz selbst; fehlt eine Übersetzung, bleibt er deutsch (nie ein leerer Text).
 * Platzhalter: {0}, {1} … werden mit den übrigen Argumenten gefüllt.
 */
export type Lang = 'de' | 'tr' | 'ar';
export type LangPref = 'auto' | Lang;
export const LANGS: Lang[] = ['de', 'tr', 'ar'];
export const LANG_NAMES: Record<Lang, string> = { de: 'Deutsch', tr: 'Türkçe', ar: 'العربية' };

const CATALOGS: Record<Lang, Record<string, string>> = { de: {}, tr: TR, ar: AR };
let current: Lang = 'de';

export const getLang = () => current;
export const setLang = (l: Lang) => { current = l; };
export const isRtl = (l: Lang = current) => l === 'ar';

/** „auto“ folgt der Handysprache (de-DE, tr-TR, ar-SA …); alles andere wird Deutsch. */
export function resolveLang(pref: LangPref, deviceLocale?: string | null): Lang {
  if (pref !== 'auto') return pref;
  const code = (deviceLocale ?? '').toLowerCase().slice(0, 2);
  return code === 'tr' || code === 'ar' ? code : 'de';
}

export function deviceLocale(): string | null {
  try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch { return null; }
}

const fill = (s: string, args: (string | number)[]) => (args.length ? s.replace(/\{(\d+)\}/g, (m, i) => (args[Number(i)] !== undefined ? String(args[Number(i)]) : m)) : s);

export function translateTo(lang: Lang, text: string, ...args: (string | number)[]): string {
  return fill(CATALOGS[lang][text] ?? text, args);
}

/** Übersetzt in die aktuelle Sprache. */
export const tr = (text: string, ...args: (string | number)[]) => translateTo(current, text, ...args);
