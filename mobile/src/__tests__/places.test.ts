import { parseSettings, DEFAULT_SETTINGS } from '../domain/settings';
import { placeById } from '../domain/places';

describe('Orte', () => {
  it('unbekannter Ort fällt auf Mitte zurück', () => expect(placeById('xyz').id).toBe('mitte'));
});

describe('Einstellungen', () => {
  it('kaputter oder leerer Stand ergibt Standardwerte', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{kaputt')).toEqual(DEFAULT_SETTINGS);
  });
  it('Erinnerungsart: gültig oder Ton, nie „aus“', () => {
    expect(parseSettings(JSON.stringify({ alertStyle: 'vibrate' })).alertStyle).toBe('vibrate');
    expect(parseSettings(JSON.stringify({ alertStyle: 'off' })).alertStyle).toBe('sound');
    expect(parseSettings(JSON.stringify({ alertStyle: 'x' })).alertStyle).toBe('sound');
  });
  it('übernimmt gültige Werte und verwirft ungültige', () => {
    const s = parseSettings(JSON.stringify({ placeId: 'spandau', alerts: { fajr: 'vibrate', dhuhr: 'laut', asr: 'sound' } }));
    expect(s.placeId).toBe('spandau');
    expect(s.alerts).toMatchObject({ fajr: 'vibrate', dhuhr: 'off', asr: 'sound', maghrib: 'off' });
  });
});
