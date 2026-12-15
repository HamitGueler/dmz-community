import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Api } from './api';
import { EAS_PROJECT_ID, isDemo } from './config';

/** Push-Benachrichtigungen (README, Abschnitt 8). Ohne Server oder EAS-Projekt-ID nicht verfügbar. */
export const pushAvailable = !isDemo && EAS_PROJECT_ID !== null;
const KEY = 'dmz.push';

Notifications.setNotificationHandler({
  handleNotification: async (n) => ({ shouldPlaySound: n.request.content.data?.quiet !== true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

export async function pushEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(KEY).catch(() => null)) === 'on';
}

export type PushResult = 'ok' | 'denied' | 'unavailable';

export async function enablePush(api: Api): Promise<PushResult> {
  if (!pushAvailable || !Device.isDevice) return 'unavailable';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Gemeinde', importance: Notifications.AndroidImportance.DEFAULT });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  const token = (await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID! })).data;
  await api.registerDevice(token);
  await AsyncStorage.setItem(KEY, 'on');
  return 'ok';
}

export async function disablePush(): Promise<void> {
  await AsyncStorage.setItem(KEY, 'off');
}

/** Nach An- oder Abmeldung das Gerät dem aktuellen Konto zuordnen (Mitglieder-Nachrichten gehen nur an aktive Mitglieder). */
export async function syncDevice(api: Api): Promise<void> {
  if (!pushAvailable || !Device.isDevice || !(await pushEnabled())) return;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID! })).data;
  await api.registerDevice(token);
}
