import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { ACTION_MABRUK, ACTION_OPEN, FAMILY_CATEGORY, mabrukPostId } from '../domain/widgets';
import { Api } from './api';
import { challengePushId } from '../domain/challenges';
import { track } from './usage';

/**
 * Mitteilungen mit Schnellaktion (README, Abschnitt 15): Familiennachrichten (Hochzeit, Geburt) tragen die
 * Kategorie „family“ mit den Knöpfen „Mabruk senden“ und „In der App öffnen“, auch auf dem Sperrbildschirm.
 * „Mabruk senden“ öffnet die App kurz und setzt die Reaktion, ohne eine bestehende Reaktion zurückzunehmen.
 */
export const actionsSupported = Platform.OS !== 'web';

export async function registerNotificationActions(): Promise<void> {
  if (!actionsSupported) return;
  await Notifications.setNotificationCategoryAsync(FAMILY_CATEGORY, [
    { identifier: ACTION_MABRUK, buttonTitle: 'Mabruk senden', options: { opensAppToForeground: true } },
    { identifier: ACTION_OPEN, buttonTitle: 'In der App öffnen', options: { opensAppToForeground: true } },
  ]);
  if (Platform.OS === 'android') {
    // Gleicher Kanal wie die Push-Nachrichten (src/data/push.ts), auf dem Sperrbildschirm mit Inhalt.
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Gemeinde', importance: Notifications.AndroidImportance.DEFAULT, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
}

export type MabrukResult = 'sent' | 'already' | 'failed';

/** Reaktion setzen, aber nie entfernen (toggleReaction schaltet um, darum vorher nachsehen). */
export async function sendMabruk(api: Api, postId: string): Promise<MabrukResult> {
  try {
    const post = (await api.posts()).find((p) => p.id === postId);
    if (!post) return 'failed';
    if (post.reacted) return 'already';
    const r = await api.toggleReaction(postId);
    if (r.reacted) track('reaction');
    return r.reacted ? 'sent' : 'failed';
  } catch (e) {
    console.warn('Mabruk konnte nicht gesendet werden', e);
    return 'failed';
  }
}

/**
 * Antworten auf Mitteilungen auswerten, auch wenn die App erst durch den Tipp gestartet wurde.
 * `ready`: erst nach dem Laden der Anmeldung, damit Mitglieder-Beiträge gefunden werden.
 */
export function useNotificationActions(api: Api, ready: boolean, handlers: { onResult: (r: MabrukResult) => void; onOpen: (link: { postId: string; kind: string | null }) => void }): void {
  // actionsSupported ist eine Konstante des Moduls (Plattform), die Bedingung ändert sich also nie zwischen zwei Renderings.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const response = actionsSupported ? Notifications.useLastNotificationResponse() : null;
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !response) return;
    const key = `${response.notification.request.identifier}:${response.actionIdentifier}`;
    if (handled.current === key) return;
    handled.current = key;
    // Nachricht einer Gemeinde-Challenge (README, Abschnitt 19): Antippen öffnet ihre Detailseite.
    const challengeId = challengePushId(response.notification.request.content.data);
    if (challengeId) { handlers.onOpen({ postId: challengeId, kind: 'challenge' }); return; }
    const postId = mabrukPostId(response.notification.request.content.data);
    if (!postId) return;
    Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => undefined);
    if (response.actionIdentifier === ACTION_MABRUK) {
      void sendMabruk(api, postId).then(handlers.onResult);
    } else {
      handlers.onOpen({ postId, kind: 'family' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ready, response]);
}

/** Zum Ausprobieren ohne Server: zeigt die neueste Familiennachricht als Mitteilung mit den Schnellaktionen. */
export async function showSampleFamilyNotification(api: Api): Promise<'ok' | 'denied' | 'none'> {
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  await registerNotificationActions();
  const post = (await api.posts()).find((p) => p.kind === 'family');
  if (!post) return 'none';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: post.title, body: post.body.slice(0, 140), categoryIdentifier: FAMILY_CATEGORY,
      data: { postId: post.id, kind: 'family' },
    },
    trigger: Platform.OS === 'android' ? { channelId: 'default' } : null,
  });
  return 'ok';
}
