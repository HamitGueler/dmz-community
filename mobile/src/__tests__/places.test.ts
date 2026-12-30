import { parseSettings, DEFAULT_SETTINGS } from '../domain/settings';
import { DEFAULT_LOCATION, placeName } from '../domain/places';

describe('Orte', () => {
  it('Standard ist Berlin, ohne Bezirk', () => expect(DEFAULT_LOCATION).toMatchObject({ name: 'Berlin', source: 'default' }));
  it('Name aus der Ortsbestimmung: Stadt statt Bezirk, Land nur im Ausland', () => {
    expect(placeName({ city: 'Berlin', district: 'Mitte', country: 'Deutschland', isoCountryCode: 'DE' }, 52.5, 13.4)).toBe('Berlin');
    expect(placeName({ city: 'Istanbul', district: 'Fatih', country: 'Türkei', isoCountryCode: 'TR' }, 41, 29)).toBe('Istanbul, Türkei');
    expect(placeName({ subregion: 'Landkreis Harz', country: 'Germany' }, 51.8, 11)).toBe('Landkreis Harz');
    expect(placeName(null, 52.123, 13.456)).toBe('52.12, 13.46');
  });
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
    expect(s.location).toEqual(DEFAULT_SETTINGS.location); // alter Bezirks-Stand wird zu Berlin
    expect(parseSettings(JSON.stringify({ location: { name: 'Mitte, Berlin', lat: 52.52, lon: 13.405, source: 'preset' } })).location).toEqual(DEFAULT_SETTINGS.location);
    expect(s.alerts).toMatchObject({ fajr: 'vibrate', dhuhr: 'off', asr: 'sound', maghrib: 'off' });
  });
});
