import { prayerDay } from '../domain/prayerCalc';

const utcMinutes = (iso: string) => { const d = new Date(iso); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const at = (day: ReturnType<typeof prayerDay>, id: string) => utcMinutes(day.times.find((t) => t.id === id)!.at);

describe('Gebetszeiten (Paket adhan, Muslimische Weltliga)', () => {
  const day = prayerDay('2026-12-14', 52.52, 13.405); // Berlin
  it('hat sechs Zeitpunkte in der richtigen Reihenfolge', () => {
    expect(day.times.map((t) => t.id)).toEqual(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']);
    const ms = day.times.map((t) => new Date(t.at).getTime());
    expect([...ms].sort((a, b) => a - b)).toEqual(ms);
  });
  it('Berlin Mitte Mitte Dezember: Zuhr gegen 11:05 UTC, Maghrib gegen 14:52 UTC (15:52 Uhr Berliner Zeit)', () => {
    expect(at(day, 'dhuhr')).toBeGreaterThan(11 * 60);
    expect(at(day, 'dhuhr')).toBeLessThan(11 * 60 + 15);
    expect(at(day, 'maghrib')).toBeGreaterThan(14 * 60 + 45);
    expect(at(day, 'maghrib')).toBeLessThan(15 * 60);
  });
  it('Hijri-Datum aus dem Paket: 5. Radschab 1448', () => expect(day.hijri).toBe('5. Radschab 1448'));
  it('weiter im Osten ist es früher (Istanbul vs. Berlin)', () => {
    expect(at(prayerDay('2026-12-14', 41.01, 28.98), 'dhuhr')).toBeLessThan(at(day, 'dhuhr'));
  });
  it('Sommer in Berlin: Ischa existiert dank Regel für hohe Breiten', () => {
    const s = prayerDay('2026-06-21', 52.52, 13.405);
    expect(Number.isNaN(new Date(s.times.find((t) => t.id === 'isha')!.at).getTime())).toBe(false);
  });
});
