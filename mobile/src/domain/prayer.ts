import { PrayerDay, PrayerTime } from './types';

/** Die fünf Pflichtgebete; der Sonnenaufgang ist nur eine Zeitmarke. */
export const isPrayer = (t: PrayerTime) => t.id !== 'sunrise';

/** Nächstes Gebet nach `now`, oder null, wenn der Tag vorbei ist (dann zählt Fadschr des Folgetags). */
export function nextPrayer(day: PrayerDay, now: number): PrayerTime | null {
  return day.times.filter(isPrayer).find((t) => new Date(t.at).getTime() > now) ?? null;
}
