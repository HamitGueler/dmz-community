import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { Api } from './api';
import { alertsSupported, SyncResult } from './prayerAlerts';
import { verseTranslations } from './quranApi';
import { fastingDaysBetween, iftarContent, iftarMessage, iftarRefs, iftarTranslationId } from '../domain/iftar';
import { pageOf } from '../domain/quranPages';
import { parseRef } from '../domain/quran';
import { parseQuranSettings } from '../domain/quranSettings';
import { IftarMode, Settings } from '../domain/settings';
import { dayKey } from '../domain/time';
import { getLang } from '../i18n/lang';

/**
 * Iftar-Erinnerung an Fastentagen (README, Abschnitt 19): lokale Mitteilung zur Maghrib-Zeit des eingestellten Standorts,
 * mit einem Bittgebet oder einem ganzen Vers aus dem Koran. Wie die Gebetserinnerungen ohne Server, bei jedem Start neu eingeplant.
 */
const PREFIX = 'iftar-';
const HORIZON_DAYS = 30;
const CHANNEL: Record<Exclude<IftarMode, 'off'>, string> = { silent: 'iftar-silent', vibrate: 'iftar-vibrate', sound: 'iftar-sound' };

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const N = Notifications;
  await N.setNotificationChannelAsync(CHANNEL.silent, { name: 'Iftar, lautlos', importance: N.AndroidImportance.LOW, sound: null, vibrationPattern: [0] });
  await N.setNotificationChannelAsync(CHANNEL.vibrate, { name: 'Iftar, Vibration', importance: N.AndroidImportance.HIGH, sound: null, vibrationPattern: [0, 400, 200, 400] });
  await N.setNotificationChannelAsync(CHANNEL.sound, { name: 'Iftar, Ton', importance: N.AndroidImportance.HIGH, sound: 'default', vibrationPattern: [0, 250, 250, 250] });
}

/** Übersetzungen laden; offline oder bei Fehlern null (dann steht der arabische Wortlaut in der Mitteilung). */
async function translations(refs: string[], id: string | null): Promise<Record<string, string> | null> {
  if (!id) return null;
  try { return await verseTranslations(refs, id); } catch (e) { console.warn('Iftar: Übersetzung nicht geladen, arabischer Text wird gezeigt', e); return null; }
}

export async function syncIftarAlerts(api: Api, settings: Settings, askPermission: boolean): Promise<SyncResult> {
  if (!alertsSupported) return 'unavailable';
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  const mode = settings.iftar;
  if (mode === 'off') return 'off';

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && askPermission) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  await ensureChannels();

  const lang = getLang();
  const quran = parseQuranSettings(await AsyncStorage.getItem('dmz.quran').catch(() => null));
  const translationId = iftarTranslationId(lang, quran.translation);
  const now = Date.now();
  const from = dayKey(new Date(now).toISOString());
  const to = dayKey(new Date(now + HORIZON_DAYS * 24 * 3600_000).toISOString());
  const { lat, lon } = settings.location;
  for (const date of fastingDaysBetween(from, to)) {
    const maghrib = (await api.prayerTimes(date, { lat, lon })).times.find((t) => t.id === 'maghrib');
    if (!maghrib) continue;
    const at = new Date(maghrib.at);
    if (at.getTime() <= now) continue;
    const content = iftarContent(date);
    const msg = iftarMessage(content, lang, await translations(iftarRefs(content), translationId));
    const ref = content.kind === 'verse' ? parseRef(content.refs[0])! : null;
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${date}`,
      content: {
        title: msg.title, body: msg.body,
        sound: mode === 'sound' ? 'default' : false,
        data: content.kind === 'dua' ? { iftar: 'dua', id: content.dua.id } : { iftar: 'verse', surah: ref!.surah, page: pageOf(ref!.surah, ref!.ayah) },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL[mode] },
    });
  }
  return 'ok';
}

type IftarData = { iftar: 'dua'; id: string } | { iftar: 'verse'; surah: number; page: number };
function iftarData(d: unknown): IftarData | null {
  const v = d as Partial<{ iftar: string; id: string; surah: number; page: number }> | null;
  if (v?.iftar === 'dua' && typeof v.id === 'string') return { iftar: 'dua', id: v.id };
  if (v?.iftar === 'verse' && typeof v.surah === 'number' && typeof v.page === 'number') return { iftar: 'verse', surah: v.surah, page: v.page };
  return null;
}

/** Tipp auf die Iftar-Mitteilung: öffnet das Bittgebet (mit Audio) oder die Koranseite des Verses. */
export function useIftarOpen(open: { dua: (id: string) => void; page: (surah: number, page: number) => void }): void {
  // Die Plattform ändert sich nie zwischen zwei Renderings, die Reihenfolge der Hooks bleibt also gleich.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const response = Platform.OS !== 'web' ? Notifications.useLastNotificationResponse() : null;
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!response) return;
    const key = response.notification.request.identifier;
    if (handled.current === key) return;
    const d = iftarData(response.notification.request.content.data);
    if (!d) return;
    handled.current = key;
    if (d.iftar === 'dua') open.dua(d.id); else open.page(d.surah, d.page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);
}
