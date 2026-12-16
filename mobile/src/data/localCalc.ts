import { prayerDay } from '../domain/prayerCalc';
import { specialDaysBetween } from '../domain/specialDays';
import { PrayerDay, SpecialDay } from '../domain/types';

/** Gebetszeiten und besondere Tage werden auf dem Handy berechnet (Pakete `adhan` und `@umalqura/core`), im Demo- wie im Serverbetrieb. */
const BERLIN = { lat: 52.52, lon: 13.405 };
export const localPrayerTimes = async (dateKey: string, at?: { lat: number; lon: number }): Promise<PrayerDay> => prayerDay(dateKey, (at ?? BERLIN).lat, (at ?? BERLIN).lon);
export const localSpecialDays = async (fromKey: string, toKey: string): Promise<SpecialDay[]> => specialDaysBetween(fromKey, toKey);
