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

