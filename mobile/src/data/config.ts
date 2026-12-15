/**
 * Betriebsart (README, Abschnitt 7): EXPO_PUBLIC_API_URL wird beim Bauen fest eingesetzt.
 * Ohne URL läuft die App im Demo-Modus mit Beispieldaten auf dem Gerät, mit URL spricht sie mit dem Backend.
 */
const raw = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
export const API_URL: string | null = raw || null;
export const isDemo = API_URL === null;
export const EAS_PROJECT_ID: string | null = (process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '').trim() || null;
export const APP_VERSION = '0.1.0';
