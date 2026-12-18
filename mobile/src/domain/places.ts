/**
 * Standort für Gebetszeiten und besondere Tage (README, Abschnitt 9): Handy-Ortung oder ein gesuchter Ort (Stadt).
 * Bis jemand den Standort bestimmt, gilt Berlin (Stadtmitte), wo die Gemeinde ist. Bezirke werden nicht mehr abgefragt (Wunsch HG, Dez 2026).
 */
export type Loc = { name: string; lat: number; lon: number; source: 'gps' | 'manual' | 'default' };

export const DEFAULT_LOCATION: Loc = { name: 'Berlin', lat: 52.5200, lon: 13.4050, source: 'default' };

export const validCoords = (lat: unknown, lon: unknown): boolean => typeof lat === 'number' && typeof lon === 'number' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && Number.isFinite(lat) && Number.isFinite(lon);

/** Anzeigename eines Orts aus der Ortsbestimmung des Handys: Stadt (nicht Bezirk oder Straße), sonst Region; mit Land, wenn nicht Deutschland. */
export function placeName(r: { city?: string | null; subregion?: string | null; region?: string | null; district?: string | null; country?: string | null; isoCountryCode?: string | null } | null | undefined, lat: number, lon: number): string {
  const town = r?.city || r?.subregion || r?.region || r?.district;
  if (!town) return `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
  const abroad = r?.isoCountryCode ? r.isoCountryCode.toUpperCase() !== 'DE' : !!r?.country && r.country !== 'Deutschland' && r.country !== 'Germany';
  return abroad && r?.country ? `${town}, ${r.country}` : town;
}
