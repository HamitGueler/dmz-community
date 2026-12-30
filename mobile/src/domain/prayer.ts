import { PrayerDay, PrayerTime } from './types';

/** Die fünf Pflichtgebete; der Sonnenaufgang ist nur eine Zeitmarke. */
export const isPrayer = (t: PrayerTime) => t.id !== 'sunrise';

/** Nächstes Gebet nach `now`, oder null, wenn der Tag vorbei ist (dann zählt Fadschr des Folgetags). */
export function nextPrayer(day: PrayerDay, now: number): PrayerTime | null {
  return day.times.filter(isPrayer).find((t) => new Date(t.at).getTime() > now) ?? null;
}

/**
 * Anteil der Wartezeit bis zum nächsten Gebet, der schon vorbei ist (0 bis 100), für den Balken im Kopf von Start und Gebet.
 * `times`: Zeiten von heute und, nach Ischa, von morgen. Beginn ist das letzte vergangene Gebet (Sonnenaufgang zählt nicht);
 * ohne vergangenes Gebet (vor Fadschr) ist der Balken leer.
 */
export function prayerProgress(times: PrayerTime[], next: PrayerTime, now: number): number {
  const end = new Date(next.at).getTime();
  const prev = times.filter(isPrayer).map((t) => new Date(t.at).getTime()).filter((t) => t <= now && t < end).pop();
  if (prev === undefined || end <= prev) return 0;
  return Math.max(0, Math.min(100, Math.round(((now - prev) / (end - prev)) * 100)));
}
