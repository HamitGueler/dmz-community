import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Api } from './api';
import { dayKey } from '../domain/time';
import { ALERT_PRAYERS, AlertMode, Settings } from '../domain/settings';
import { tr } from '../i18n/lang';

/**
 * Gebetserinnerungen als lokale Benachrichtigungen (README, Abschnitt 9): kein Server nötig, laufen auch im Demo-Modus.
 * Es werden die nächsten Tage fest eingeplant und bei jedem App-Start sowie bei jeder Änderung neu berechnet.
 */
export const alertsSupported = Platform.OS !== 'web';
/** Wahr, wenn beim Bauen eine Adhan-Aufnahme in `assets/sounds/adhan.mp3` lag (siehe app.config.js). */
export const adhanAvailable = (Constants.expoConfig?.extra as { hasAdhan?: boolean } | undefined)?.hasAdhan === true;

const PREFIX = 'prayer-';
const DAYS = 5;
const CHANNEL: Record<Exclude<AlertMode, 'off'>, string> = { silent: 'prayer-silent', vibrate: 'prayer-vibrate', sound: 'prayer-sound', adhan: 'prayer-adhan' };

export type SyncResult = 'ok' | 'off' | 'denied' | 'unavailable';

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const N = Notifications;
  await N.setNotificationChannelAsync(CHANNEL.silent, { name: 'Gebetszeit, lautlos', importance: N.AndroidImportance.LOW, sound: null, vibrationPattern: [0] });
  await N.setNotificationChannelAsync(CHANNEL.vibrate, { name: 'Gebetszeit, Vibration', importance: N.AndroidImportance.HIGH, sound: null, vibrationPattern: [0, 400, 200, 400] });
  await N.setNotificationChannelAsync(CHANNEL.sound, { name: 'Gebetszeit, Ton', importance: N.AndroidImportance.HIGH, sound: 'default', vibrationPattern: [0, 250, 250, 250] });
  if (adhanAvailable) await N.setNotificationChannelAsync(CHANNEL.adhan, { name: 'Gebetszeit, Adhan', importance: N.AndroidImportance.HIGH, sound: 'adhan.mp3', vibrationPattern: [0, 250, 250, 250] });
}

async function cancelAll(): Promise<void> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

/** Erinnerungen passend zu den Einstellungen neu einplanen. `askPermission`: nur nach einer Nutzeraktion die Berechtigung erfragen. */
export async function syncPrayerAlerts(api: Api, settings: Settings, askPermission: boolean): Promise<SyncResult> {
  if (!alertsSupported) return 'unavailable';
  await cancelAll();
  const active = ALERT_PRAYERS.filter((p) => settings.alerts[p] !== 'off');
  if (active.length === 0) return 'off';

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && askPermission) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  await ensureChannels();

  const place = settings.location;
  const now = Date.now();
  for (let i = 0; i < DAYS; i++) {
    const day = await api.prayerTimes(dayKey(new Date(now + i * 24 * 3600_000).toISOString()), { lat: place.lat, lon: place.lon });
    for (const t of day.times) {
      const id = t.id as (typeof ALERT_PRAYERS)[number];
      if (!ALERT_PRAYERS.includes(id)) continue;
      const mode = settings.alerts[id];
      const at = new Date(t.at);
      if (mode === 'off' || at.getTime() <= now) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `${PREFIX}${day.date}-${t.id}`,
        content: {
          title: tr('{0}-Gebet', tr(t.name)), body: tr('Es ist Zeit für {0} ({1} Uhr).', tr(t.name), t.time),
          // iOS kennt nur Ton an oder aus; „Vibration“ und „Lautlos“ erscheinen dort ohne Ton (die Vibration folgt den Systemeinstellungen).
          sound: mode === 'sound' ? 'default' : mode === 'adhan' ? 'adhan.mp3' : false,
          data: { quiet: mode === 'silent' || mode === 'vibrate' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL[mode] },
      });
    }
  }
  return 'ok';
}
