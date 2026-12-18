import { DEFAULT_LOCATION, Loc, validCoords } from './places';

import type { LangPref } from '../i18n/lang';
import { DEFAULT_SUPPORT, parseSupport, SupportState } from './support';

/** Wie ein Gebet gemeldet wird: aus, lautlos (nur Banner), nur Vibration, Ton, oder Adhan (nur, wenn die App mit Adhan-Aufnahme gebaut wurde). */
export type AlertMode = 'off' | 'silent' | 'vibrate' | 'sound' | 'adhan';
export const ALERT_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type AlertPrayer = (typeof ALERT_PRAYERS)[number];

/** Iftar-Erinnerung an Fastentagen (README, Abschnitt 19): wie eine Gebetserinnerung, aber ohne Adhan. */
export type IftarMode = Exclude<AlertMode, 'adhan'>;
export const IFTAR_MODES: IftarMode[] = ['off', 'sound', 'vibrate', 'silent'];

export type Settings = { language: LangPref; location: Loc; alerts: Record<AlertPrayer, AlertMode>; specialDayAlerts: boolean; alertStyle: Exclude<AlertMode, 'off'>; iftar: IftarMode;
  /** Anonyme Nutzungsstatistik (README, Abschnitt 20); abschaltbar im Profil. */
  usageStats: boolean;
  /** Freiwillige Unterstützung der App (README, Abschnitt 21), nur auf dem Gerät. */
  support: SupportState };
export const DEFAULT_SETTINGS: Settings = {
  language: 'auto',
  location: DEFAULT_LOCATION,
  alerts: { fajr: 'off', dhuhr: 'off', asr: 'off', maghrib: 'off', isha: 'off' },
  specialDayAlerts: false,
  alertStyle: 'sound',
  iftar: 'off',
  usageStats: true,
  support: DEFAULT_SUPPORT,
};

const MODES: AlertMode[] = ['off', 'silent', 'vibrate', 'sound', 'adhan'];

/**
 * Gespeicherter Standort. Nur Ortung („gps“) und gesuchte Orte („manual“) bleiben; ein früher gewählter Berliner Bezirk
 * (alter Stand mit `placeId` oder Quelle „preset“) wird zu Berlin, weil keine Bezirke mehr angeboten werden.
 */
function parseLoc(v: Partial<Settings> & { placeId?: string }): Loc {
  const l = v.location as (Partial<Loc> & { source?: string }) | undefined;
  if (l && validCoords(l.lat, l.lon) && typeof l.name === 'string' && l.name && (l.source === 'gps' || l.source === 'manual')) return { name: l.name.slice(0, 80), lat: l.lat as number, lon: l.lon as number, source: l.source };
  return DEFAULT_LOCATION;
}

/** Gespeicherte Werte prüfen; Unbekanntes fällt auf den Standard zurück (kein Absturz bei altem oder kaputtem Stand). */
export function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const v = JSON.parse(raw) as Partial<Settings> & { placeId?: string };
    const alerts = { ...DEFAULT_SETTINGS.alerts };
    for (const p of ALERT_PRAYERS) { const m = v.alerts?.[p]; if (m && MODES.includes(m)) alerts[p] = m; }
    const language = v.language === 'de' || v.language === 'tr' || v.language === 'ar' ? v.language : 'auto';
    return { language, location: parseLoc(v), alerts, specialDayAlerts: v.specialDayAlerts === true, alertStyle: v.alertStyle && MODES.includes(v.alertStyle) && (v.alertStyle as string) !== 'off' ? v.alertStyle : 'sound',
      iftar: v.iftar && IFTAR_MODES.includes(v.iftar) ? v.iftar : 'off', usageStats: v.usageStats !== false, support: parseSupport(v.support) };
  } catch { return DEFAULT_SETTINGS; }
}
