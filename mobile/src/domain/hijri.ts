import { tr } from '../i18n/lang';
import uq from '@umalqura/core';

/** Hijri-Datum nach dem Umm-al-Qura-Kalender, berechnet vom geprüften Paket `@umalqura/core` (Jahre 1318 bis 1500, etwa 1900 bis 2077). */
export const HIJRI_MONTHS = ['Muharram', 'Safar', 'Rabi I', 'Rabi II', 'Dschumada I', 'Dschumada II', 'Radschab', 'Schaban', 'Ramadan', 'Schawwal', 'Dhu l-Qada', 'Dhu l-Hiddscha'];

export type HijriDate = { y: number; m: number; d: number };

/** Hijri-Datum eines Kalendertags (Jahr, Monat, Tag in Ortszeit); null außerhalb des unterstützten Bereichs. */
export function hijriOf(year: number, month1: number, day: number): HijriDate | null {
  try {
    const u = uq(new Date(year, month1 - 1, day, 12, 0, 0));
    return { y: u.hy, m: u.hm, d: u.hd };
  } catch { return null; }
}

export function hijriText(year: number, month1: number, day: number): string {
  const h = hijriOf(year, month1, day);
  return h ? `${h.d}. ${tr(HIJRI_MONTHS[h.m - 1])} ${h.y}` : '';
}
