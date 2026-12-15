import { parseSettings, DEFAULT_SETTINGS } from '../domain/settings';
import { placeById, qiblaBearing, turnToQibla } from '../domain/places';

describe('Qibla', () => {
  it('liegt in Berlin bei etwa 136 Grad (Südost)', () => {
    const b = qiblaBearing(52.52, 13.405);
    expect(b).toBeGreaterThan(135);
    expect(b).toBeLessThan(137.5);
  });
  it('von Mekka aus Norden/Süden sinnvoll, von weiter westlich mehr östlich', () => {
    expect(qiblaBearing(51.5, -0.12)).toBeGreaterThan(115); // London ~119°
    expect(qiblaBearing(51.5, -0.12)).toBeLessThan(122);
  });
  it('turnToQibla dreht kürzeste Richtung', () => {
    expect(turnToQibla(136, 136)).toBe(0);
    expect(turnToQibla(10, 350)).toBe(20);
    expect(turnToQibla(350, 10)).toBe(-20);
    expect(Math.abs(turnToQibla(180, 0))).toBe(180);
  });
  it('unbekannter Ort fällt auf Mitte zurück', () => expect(placeById('xyz').id).toBe('mitte'));
});

describe('Einstellungen', () => {
  it('kaputter oder leerer Stand ergibt Standardwerte', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{kaputt')).toEqual(DEFAULT_SETTINGS);
  });
  it('übernimmt gültige Werte und verwirft ungültige', () => {
    const s = parseSettings(JSON.stringify({ placeId: 'spandau', alerts: { fajr: 'vibrate', dhuhr: 'laut', asr: 'sound' } }));
    expect(s.placeId).toBe('spandau');
    expect(s.alerts).toMatchObject({ fajr: 'vibrate', dhuhr: 'off', asr: 'sound', maghrib: 'off' });
  });
});
