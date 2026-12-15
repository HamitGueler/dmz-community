/** Orte in Berlin für die Gebetszeiten (Näherung: Bezirksmitte) und die Richtung nach Mekka (Qibla). */
export type Place = { id: string; name: string; lat: number; lon: number };

export const DEFAULT_PLACE_ID = 'mitte';
export const PLACES: Place[] = [
  { id: 'mitte', name: 'Mitte', lat: 52.5200, lon: 13.4050 },
  { id: 'friedrichshain-kreuzberg', name: 'Friedrichshain-Kreuzberg', lat: 52.5000, lon: 13.4300 },
  { id: 'pankow', name: 'Pankow', lat: 52.5700, lon: 13.4100 },
  { id: 'charlottenburg-wilmersdorf', name: 'Charlottenburg-Wilmersdorf', lat: 52.5000, lon: 13.2800 },
  { id: 'spandau', name: 'Spandau', lat: 52.5350, lon: 13.2000 },
  { id: 'steglitz-zehlendorf', name: 'Steglitz-Zehlendorf', lat: 52.4300, lon: 13.2500 },
  { id: 'tempelhof-schoeneberg', name: 'Tempelhof-Schöneberg', lat: 52.4700, lon: 13.3700 },
  { id: 'neukoelln', name: 'Neukölln', lat: 52.4400, lon: 13.4500 },
  { id: 'treptow-koepenick', name: 'Treptow-Köpenick', lat: 52.4400, lon: 13.5700 },
  { id: 'marzahn-hellersdorf', name: 'Marzahn-Hellersdorf', lat: 52.5300, lon: 13.5900 },
  { id: 'lichtenberg', name: 'Lichtenberg', lat: 52.5200, lon: 13.4900 },
  { id: 'reinickendorf', name: 'Reinickendorf', lat: 52.5900, lon: 13.3000 },
];

export const placeById = (id: string | null | undefined): Place => PLACES.find((p) => p.id === id) ?? PLACES[0];

/** Kaaba in Mekka. */
const KAABA = { lat: 21.4225, lon: 39.8262 };

/** Himmelsrichtung nach Mekka in Grad rechtweisend (0 = Norden, im Uhrzeigersinn), Großkreis. */
export function qiblaBearing(lat: number, lon: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLon = r(KAABA.lon - lon);
  const y = Math.sin(dLon);
  const x = Math.cos(r(lat)) * Math.tan(r(KAABA.lat)) - Math.sin(r(lat)) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Ungefähre Missweisung in Berlin (Magnetfeld, Stand 2026: etwa 5° östlich); rechtweisend = magnetisch + Missweisung. */
export const DECLINATION_BERLIN = 5;

/** Wie weit (in Grad, −180 bis 180) der Pfeil gedreht werden muss: Qibla minus Blickrichtung des Handys. */
export function turnToQibla(qibla: number, heading: number): number {
  return ((((qibla - heading) % 360) + 540) % 360) - 180;
}
