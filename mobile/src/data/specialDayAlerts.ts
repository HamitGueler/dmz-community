import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Api } from './api';
import { alertsSupported } from './prayerAlerts';
import { Settings } from '../domain/settings';
import { SpecialDay } from '../domain/types';
import { dayKey } from '../domain/time';

const PREFIX = 'special-';
const CHANNEL = 'special-days';
const HORIZON_DAYS = 45;
const MAX = 40; // iOS merkt sich höchstens 64 geplante Mitteilungen; die Gebetserinnerungen brauchen ebenfalls Platz.

export type Reminder = { id: string; at: Date; title: string; body: string };

/**
 * Wann erinnert wird: Fastentage am Abend davor um 19 Uhr, Feste und besondere Nächte morgens um 8 Uhr.
 * Reine Funktion, damit sie sich ohne Handy testen lässt. `info`-Tage (zum Beispiel Freitag) lösen keine Erinnerung aus.
 */
export function remindersFor(days: SpecialDay[], now: number): Reminder[] {
  const out: Reminder[] = [];
  for (const d of days) {
    if (d.kind === 'info') continue;
    const [y, m, dd] = d.date.split('-').map(Number);
    // Ortszeit des Handys; die Gemeinde ist in Berlin, das Handy dort ebenfalls.
    const at = d.kind === 'fasten' ? new Date(y, m - 1, dd - 1, 19, 0, 0) : new Date(y, m - 1, dd, 8, 0, 0);
    if (at.getTime() <= now) continue;
    out.push({ id: `${PREFIX}${d.date}-${d.id}`, at, title: d.kind === 'fasten' ? `Morgen: ${d.title}` : d.title, body: d.hint });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX);
}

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
  const days = await api.specialDays(from, to);
  for (const r of remindersFor(days, now)) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
  return 'ok';
}
