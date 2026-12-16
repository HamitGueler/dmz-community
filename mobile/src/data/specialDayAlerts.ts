import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Api } from './api';
import { alertsSupported } from './prayerAlerts';
import { remindersFor, specialDaysBetween } from '../domain/specialDays';
import { Settings } from '../domain/settings';
import { dayKey } from '../domain/time';

const PREFIX = 'special-';
const CHANNEL = 'special-days';
const HORIZON_DAYS = 60;

/** Erinnerungen an besondere Tage neu einplanen (lokal, ohne Server-Push). */
export async function syncSpecialDayAlerts(api: Api, settings: Settings, askPermission: boolean): Promise<'ok' | 'off' | 'denied' | 'unavailable'> {
  if (!alertsSupported) return 'unavailable';
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!settings.specialDayAlerts) return 'off';

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && askPermission) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Besondere Tage', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const now = Date.now();
  const from = dayKey(new Date(now).toISOString());
  const to = dayKey(new Date(now + HORIZON_DAYS * 24 * 3600_000).toISOString());
  const days = specialDaysBetween(from, to);
  for (const r of remindersFor(days, now)) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
  return 'ok';
}
