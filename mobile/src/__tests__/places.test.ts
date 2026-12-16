import { parseSettings, DEFAULT_SETTINGS } from '../domain/settings';
import { placeById } from '../domain/places';

describe('Orte', () => {
  it('unbekannter Ort fällt auf Mitte zurück', () => expect(placeById('xyz').id).toBe('mitte'));
});

describe('Einstellungen', () => {
  it('übernimmt einen gültigen Standort und verwirft ungültige Koordinaten', () => {
    expect(parseSettings(JSON.stringify({ location: { name: 'Köln', lat: 50.94, lon: 6.96, source: 'gps' } })).location).toEqual({ name: 'Köln', lat: 50.94, lon: 6.96, source: 'gps' });
    expect(parseSettings(JSON.stringify({ location: { name: 'X', lat: 999, lon: 6 } })).location).toEqual(DEFAULT_SETTINGS.location);
  });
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
    expect(s.location).toMatchObject({ name: 'Spandau, Berlin', source: 'preset' }); // Migration vom alten Bezirks-Stand
    expect(s.alerts).toMatchObject({ fajr: 'vibrate', dhuhr: 'off', asr: 'sound', maghrib: 'off' });
  });
});
