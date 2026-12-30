/** Einstellungen der Koran-Ansicht (README, Abschnitt 14). Gespeichert unter eigenem Schlüssel, unabhängig von den Gebetseinstellungen. */

export type QuranFont = 'amiriQuran' | 'amiri' | 'scheherazade' | 'naskh';
/** page: 15-Zeilen-Mushafseite, an den Bildschirm angepasst; flow: große Schrift mit Zeilenumbruch; translation: Vers für Vers mit Übersetzung. */
export type QuranMode = 'page' | 'flow' | 'translation';
const MODES: QuranMode[] = ['page', 'flow', 'translation'];

/** Schriftstile: Familie wie in `QURAN_FONT_FILES` geladen. Alle Schriften stehen unter der SIL Open Font License. */
export const QURAN_FONTS: { value: QuranFont; label: string; family: string }[] = [
  { value: 'amiriQuran', label: 'Amiri Quran (Mushaf-Stil)', family: 'AmiriQuran_400Regular' },
  { value: 'amiri', label: 'Amiri (klassisches Naskh)', family: 'Amiri_400Regular' },
  { value: 'scheherazade', label: 'Scheherazade (gut lesbar)', family: 'ScheherazadeNew_400Regular' },
  { value: 'naskh', label: 'Noto Naskh (schlicht)', family: 'NotoNaskhArabic_400Regular' },
];

/** Übersetzungen über die Quran.com-Schnittstelle (Ressourcen-ID). „0“ heißt: keine Übersetzung. */
export const TRANSLATIONS: { value: string; label: string; lang: 'de' | 'tr' | 'en' | ''; credit: string }[] = [
  { value: '0', label: 'Keine Übersetzung', lang: '', credit: '' },
  { value: '27', label: 'Deutsch – Bubenheim und Elyas', lang: 'de', credit: 'Frank Bubenheim und Nadeem Elyas' },
  { value: '208', label: 'Deutsch – Abu Rida', lang: 'de', credit: 'Abu Rida Muhammad ibn Ahmad ibn Rassoul' },
  { value: '77', label: 'Türkisch – Diyanet', lang: 'tr', credit: 'Diyanet İşleri' },
  { value: '52', label: 'Türkisch – Elmalılı Hamdi Yazır', lang: 'tr', credit: 'Elmalılı Hamdi Yazır' },
  { value: '20', label: 'Englisch – Saheeh International', lang: 'en', credit: 'Saheeh International' },
];

/** Rezitatoren über die Quran.com-Schnittstelle (recitation id). */
export const RECITERS: { value: string; label: string }[] = [
  { value: '7', label: 'Mishari Raschid al-Afasy' },
  { value: '3', label: 'Abdurrahman as-Sudais' },
  { value: '2', label: 'Abdulbasit Abdussamad (Murattal)' },
  { value: '6', label: 'Mahmud Khalil al-Husary' },
  { value: '12', label: 'Mahmud Khalil al-Husary (Lehrvortrag)' },
  { value: '9', label: 'Muhammad Siddiq al-Minschawi' },
  { value: '4', label: 'Abu Bakr asch-Schatri' },
];

/** Feste Größen für Fließtext, Vers-für-Vers und Bittgebete; die Seitenansicht passt sich selbst an. */
export const FONT_SIZES = [22, 26, 30, 34, 40, 46] as const;

export type QuranSettings = { font: QuranFont; size: number; translation: string; reciter: string; mode: QuranMode; lastPage: number;
  /** Antippen von „Koran“ öffnet direkt die zuletzt gelesene Seite. */
  openLast: boolean;
  /** Lafzatullah („Allah“) im Mushaf rot hervorheben, wie in türkischen Drucken (z. B. Kur'an-ı Kerîm-App). */
  redAllah: boolean;
  /** Hinweis „Vers lange drücken für Übersetzung“ in der Seitenansicht zeigen, bis man es einmal getan hat. */
  verseHint: boolean };
export const DEFAULT_QURAN_SETTINGS: QuranSettings = { font: 'amiriQuran', size: 30, translation: '27', reciter: '7', mode: 'page', lastPage: 1, openLast: true, redAllah: true, verseHint: true };

export const fontFamily = (f: QuranFont): string => (QURAN_FONTS.find((x) => x.value === f) ?? QURAN_FONTS[0]).family;
export const translationInfo = (id: string) => TRANSLATIONS.find((t) => t.value === id) ?? TRANSLATIONS[0];
export const reciterName = (id: string): string => RECITERS.find((r) => r.value === id)?.label ?? RECITERS[0].label;

/** Nächste oder vorige Schriftgröße aus der festen Reihe. */
export function stepSize(size: number, dir: 1 | -1): number {
  const i = FONT_SIZES.findIndex((s) => s >= size);
  const cur = i < 0 ? FONT_SIZES.length - 1 : i;
  return FONT_SIZES[Math.min(FONT_SIZES.length - 1, Math.max(0, cur + dir))];
}

/** Gespeicherte Werte prüfen; Unbekanntes fällt auf den Standard zurück. */
export function parseQuranSettings(raw: string | null): QuranSettings {
  if (!raw) return DEFAULT_QURAN_SETTINGS;
  try {
    const v = JSON.parse(raw) as Partial<QuranSettings>;
    const d = DEFAULT_QURAN_SETTINGS;
    return {
      font: QURAN_FONTS.some((f) => f.value === v.font) ? (v.font as QuranFont) : d.font,
      size: typeof v.size === 'number' && (FONT_SIZES as readonly number[]).includes(v.size) ? v.size : d.size,
      translation: TRANSLATIONS.some((t) => t.value === v.translation) ? (v.translation as string) : d.translation,
      reciter: RECITERS.some((r) => r.value === v.reciter) ? (v.reciter as string) : d.reciter,
      mode: (v.mode as string) === 'mushaf' ? 'page' : MODES.includes(v.mode as QuranMode) ? (v.mode as QuranMode) : d.mode,
      lastPage: typeof v.lastPage === 'number' && v.lastPage >= 1 && v.lastPage <= 604 ? Math.round(v.lastPage) : d.lastPage,
      openLast: typeof v.openLast === 'boolean' ? v.openLast : d.openLast,
      redAllah: typeof v.redAllah === 'boolean' ? v.redAllah : d.redAllah,
      verseHint: typeof v.verseHint === 'boolean' ? v.verseHint : d.verseHint,
    };
  } catch { return DEFAULT_QURAN_SETTINGS; }
}

/** Audio-Pfad der Schnittstelle zur vollen URL: relativ („Alafasy/mp3/…“) unter verses.quran.com, protokollrelativ („//mirrors…“) mit https. */
export function audioUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith('//')) return `https:${path}`;
  return `https://verses.quran.com/${path.replace(/^\/+/, '')}`;
}
