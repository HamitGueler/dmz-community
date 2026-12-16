import { CalculationMethod, Coordinates, HighLatitudeRule, PrayerTimes } from 'adhan';
import { hijriText } from './hijri';
import { PrayerDay, PrayerTime } from './types';

/**
 * Gebetszeiten mit dem etablierten Paket `adhan` (Batoul Apps, MIT): Methode der Muslimischen Weltliga,
 * für hohe Breiten die empfohlene Regel des Pakets. Kein Server nötig, funktioniert überall und offline.
 * Uhrzeiten erscheinen in der Zeitzone des Handys.
 */
const p2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;

export function prayerDay(dateKey: string, lat: number, lon: number): PrayerDay {
  const [y, m, d] = dateKey.split('-').map(Number);
  const coords = new Coordinates(lat, lon);
  const params = CalculationMethod.MuslimWorldLeague();
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  const t = new PrayerTimes(coords, new Date(y, m - 1, d, 12, 0, 0), params);
  const row = (id: string, name: string, arabic: string, at: Date): PrayerTime => ({ id, name, arabic, time: hhmm(at), at: at.toISOString() });
  return {
    date: dateKey,
    hijri: hijriText(y, m, d),
    times: [
      row('fajr', 'Fadschr', 'الفجر', t.fajr), row('sunrise', 'Sonnenaufgang', 'الشروق', t.sunrise), row('dhuhr', 'Zuhr', 'الظهر', t.dhuhr),
      row('asr', 'Asr', 'العصر', t.asr), row('maghrib', 'Maghrib', 'المغرب', t.maghrib), row('isha', 'Ischa', 'العشاء', t.isha),
    ],
  };
}
