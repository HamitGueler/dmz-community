import { tr } from '../i18n/lang';

/**
 * Zeiten kommen als UTC-ISO vom Server und werden in Berliner Zeit angezeigt, egal wo das Handy steht.
 * Eigene Umrechnung statt Intl, weil Intl mit Zeitzonen auf manchen Android-Geräten fehlt.
 */
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const monthName = (m0: number) => tr(MONTHS[m0]);
export const weekdayName = (wd: number) => tr(WEEKDAYS[wd]);
export const weekdayShort = (wd: number) => tr(WEEKDAYS[wd].slice(0, 2));

/** Letzter Sonntag des Monats (Tag im Monat, 1-basiert). */
function lastSunday(year: number, month0: number): number {
  const last = new Date(Date.UTC(year, month0 + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

/** Mitteleuropäische Sommerzeit: von letztem Sonntag im März 01:00 UTC bis letztem Sonntag im Oktober 01:00 UTC. */
export function berlinOffsetMinutes(utcMs: number): number {
  const y = new Date(utcMs).getUTCFullYear();
  const start = Date.UTC(y, 2, lastSunday(y, 2), 1);
  const end = Date.UTC(y, 9, lastSunday(y, 9), 1);
  return utcMs >= start && utcMs < end ? 120 : 60;
}

export type Parts = { year: number; month0: number; day: number; hour: number; minute: number; weekday: number };

export function berlinParts(iso: string | number | Date): Parts {
  const ms = typeof iso === 'number' ? iso : new Date(iso).getTime();
  const d = new Date(ms + berlinOffsetMinutes(ms) * 60_000);
  return { year: d.getUTCFullYear(), month0: d.getUTCMonth(), day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), weekday: d.getUTCDay() };
}

/** Berliner Wandzeit → UTC-ISO. Gibt es die Zeit nicht (Lücke bei der Umstellung), null. */
export function berlinToIso(year: number, month0: number, day: number, hour: number, minute: number): string | null {
  const naive = Date.UTC(year, month0, day, hour, minute);
  for (const off of [120, 60]) {
    const utc = naive - off * 60_000;
    if (berlinOffsetMinutes(utc) === off) return new Date(utc).toISOString();
  }
  return null;
}

const p2 = (n: number) => String(n).padStart(2, '0');
export const formatTime = (iso: string) => { const p = berlinParts(iso); return `${p2(p.hour)}:${p2(p.minute)}`; };
export const formatDate = (iso: string) => { const p = berlinParts(iso); return `${p2(p.day)}.${p2(p.month0 + 1)}.${p.year}`; };
export const formatDayLong = (iso: string) => { const p = berlinParts(iso); return `${tr(WEEKDAYS[p.weekday])}, ${p.day}. ${tr(MONTHS[p.month0])}`; };

/** Kalendertag in Berliner Zeit als Schlüssel JJJJ-MM-TT. */
export const dayKey = (iso: string) => { const p = berlinParts(iso); return `${p.year}-${p2(p.month0 + 1)}-${p2(p.day)}`; };
export const todayKey = (now: number = Date.now()) => dayKey(new Date(now).toISOString());

/** „vor 2 Std“, „gestern“, sonst Datum. */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const min = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (min < 1) return tr('gerade eben');
  if (min < 60) return tr('vor {0} Min', min);
  if (min < 24 * 60) return tr('vor {0} Std', Math.floor(min / 60));
  if (min < 48 * 60) return tr('gestern');
  return formatDate(iso);
}

/**
 * Veröffentlichungszeit, dezent an Beiträgen (Wunsch HG, 17.12.2026): „Heute, 14:30“, „Gestern, 09:12“,
 * im selben Jahr „14.12., 18:05“, sonst „14.12.2025“. Immer Berliner Zeit.
 */
export function postedTime(iso: string, now: number = Date.now()): string {
  const p = berlinParts(iso);
  const t = `${p2(p.hour)}:${p2(p.minute)}`;
  const key = dayKey(iso);
  if (key === todayKey(now)) return tr('Heute, {0}', t);
  if (key === todayKey(now - 24 * 3600_000)) return tr('Gestern, {0}', t);
  if (p.year === berlinParts(new Date(now).toISOString()).year) return `${p2(p.day)}.${p2(p.month0 + 1)}., ${t}`;
  return formatDate(iso);
}

/**
 * Zeit an Beitragskarten nach Wahlpunkt A (`theme/choices.ts`). „auto“ (Empfehlung des Entwurfs): heute relativ („vor 2 Std“),
 * gestern mit Uhrzeit („Gestern, 19:40“), sonst Wochentag und Datum („Mo, 14. Dez“, aus älteren Jahren „14.12.2025“).
 * „relative“: nur relativ, „datetime“: wie `postedTime`, „off“: leer (die Detailseite nennt die Zeit weiterhin).
 */
export function cardTime(iso: string, style: 'auto' | 'relative' | 'datetime' | 'off', now: number = Date.now()): string {
  if (style === 'off') return '';
  if (style === 'datetime') return postedTime(iso, now);
  const min = Math.floor((now - new Date(iso).getTime()) / 60_000);
  const key = dayKey(iso);
  if (style === 'relative') {
    if (min < 1) return tr('gerade eben');
    if (min < 60) return tr('vor {0} Min', min);
    if (key === todayKey(now)) return tr('vor {0} Std', Math.floor(min / 60));
    if (key === todayKey(now - 24 * 3600_000)) return tr('gestern');
    return tr('vor {0} Tagen', Math.max(2, Math.round(min / (24 * 60))));
  }
  if (key === todayKey(now)) return min < 1 ? tr('gerade eben') : min < 60 ? tr('vor {0} Min', Math.max(0, min)) : tr('vor {0} Std', Math.floor(min / 60));
  const p = berlinParts(iso);
  if (key === todayKey(now - 24 * 3600_000)) return tr('Gestern, {0}', `${p2(p.hour)}:${p2(p.minute)}`);
  if (p.year !== berlinParts(new Date(now).toISOString()).year) return formatDate(iso);
  return tr('{0}, {1}. {2}', weekdayShort(p.weekday), p.day, tr(MONTHS_SHORT_DE[p.month0]));
}
const MONTHS_SHORT_DE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

/** Vorleselabel zur Veröffentlichungszeit: „Veröffentlicht am 14.12.2026 um 18:05 Uhr“. */
export const postedLabel = (iso: string) => tr('Veröffentlicht am {0} um {1} Uhr', formatDate(iso), formatTime(iso));

/** „in 1 Std 12 Min“ bis zu einem Zeitpunkt. */
export function untilText(targetIso: string, now: number = Date.now()): string {
  const min = Math.max(0, Math.round((new Date(targetIso).getTime() - now) / 60_000));
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return tr('in {0} Min', m);
  return tr('in {0} Std {1} Min', h, m);
}

/** Eingabe „TT.MM.JJJJ“ → [Jahr, Monat0, Tag] oder null. */
export function parseDateInput(s: string): [number, number, number] | null {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s.trim());
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === mo - 1 && check.getUTCDate() === d ? [y, mo - 1, d] : null;
}

/** Eingabe „HH:MM“ → [Stunde, Minute] oder null. */
export function parseTimeInput(s: string): [number, number] | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const [h, mi] = [Number(m[1]), Number(m[2])];
  return h < 24 && mi < 60 ? [h, mi] : null;
}

export function daysInMonth(year: number, month0: number): number { return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate(); }
/** Wochentag des Monatsersten, Montag = 0. */
export function firstWeekdayMonday0(year: number, month0: number): number { return (new Date(Date.UTC(year, month0, 1)).getUTCDay() + 6) % 7; }

/** „noch 26 Tage“, „noch 9 Std“, „noch 20 Min“ für Fristen. */
export function remainingText(targetIso: string, now: number = Date.now()): string {
  const min = Math.round((new Date(targetIso).getTime() - now) / 60_000);
  if (min <= 0) return tr('beendet');
  if (min >= 2 * 24 * 60) return tr('noch {0} Tage', Math.floor(min / 1440));
  if (min >= 60) return tr('noch {0} Std', Math.floor(min / 60));
  return tr('noch {0} Min', min);
}
