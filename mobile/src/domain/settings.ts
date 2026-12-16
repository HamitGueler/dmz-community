import { DEFAULT_PLACE_ID } from './places';

/** Wie ein Gebet gemeldet wird: aus, lautlos (nur Banner), nur Vibration, Ton, oder Adhan (nur, wenn die App mit Adhan-Aufnahme gebaut wurde). */
export type AlertMode = 'off' | 'silent' | 'vibrate' | 'sound' | 'adhan';
export const ALERT_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type AlertPrayer = (typeof ALERT_PRAYERS)[number];

export type Settings = { placeId: string; alerts: Record<AlertPrayer, AlertMode>; specialDayAlerts: boolean; alertStyle: Exclude<AlertMode, 'off'> };
export const DEFAULT_SETTINGS: Settings = {
  placeId: DEFAULT_PLACE_ID,
  alerts: { fajr: 'off', dhuhr: 'off', asr: 'off', maghrib: 'off', isha: 'off' },
  specialDayAlerts: false,
  alertStyle: 'sound',
};

const MODES: AlertMode[] = ['off', 'silent', 'vibrate', 'sound', 'adhan'];

/** Gespeicherte Werte prüfen; Unbekanntes fällt auf den Standard zurück (kein Absturz bei altem oder kaputtem Stand). */
export function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const v = JSON.parse(raw) as Partial<Settings>;
    const alerts = { ...DEFAULT_SETTINGS.alerts };
    for (const p of ALERT_PRAYERS) { const m = v.alerts?.[p]; if (m && MODES.includes(m)) alerts[p] = m; }
    return { placeId: typeof v.placeId === 'string' ? v.placeId : DEFAULT_PLACE_ID, alerts, specialDayAlerts: v.specialDayAlerts === true, alertStyle: v.alertStyle && MODES.includes(v.alertStyle) && (v.alertStyle as string) !== 'off' ? v.alertStyle : 'sound' };
  } catch { return DEFAULT_SETTINGS; }
}
