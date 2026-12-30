/**
 * Betriebsart (README, Abschnitt 7): EXPO_PUBLIC_API_URL wird beim Bauen fest eingesetzt.
 * Ohne URL läuft die App im Demo-Modus mit Beispieldaten auf dem Gerät, mit URL spricht sie mit dem Backend.
 */
import { Platform } from 'react-native';

const raw = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
export const API_URL: string | null = raw || null;
export const isDemo = API_URL === null;
/** Öffentliche Vorschau im Browser mit Beispieldaten (README, Abschnitt 11); die App zeigt dann oben einen Hinweis. */
export const isWebPreview = isDemo && Platform.OS === 'web';
export const EAS_PROJECT_ID: string | null = (process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '').trim() || null;
export const APP_VERSION = '0.1.0';
