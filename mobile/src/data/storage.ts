import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Sitzung sicher speichern: Keychain/Keystore auf dem Handy, im Browser (nur Vorschau) localStorage. */
const KEY = 'dmz.session';
export async function saveSessionRaw(value: string): Promise<void> {
  if (Platform.OS === 'web') { globalThis.localStorage?.setItem(KEY, value); return; }
  await SecureStore.setItemAsync(KEY, value);
}
export async function loadSessionRaw(): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}

/** Anonyme Geräte-ID: lässt Gäste ohne Anmeldung reagieren (einmal pro Beitrag zählen), ohne dass jemand erkennbar ist. */
const DEVICE_KEY = 'dmz.device';
let deviceId: string | null = null;
export async function getDeviceId(): Promise<string> {
  if (deviceId) return deviceId;
  const read = async () => (Platform.OS === 'web' ? globalThis.localStorage?.getItem(DEVICE_KEY) ?? null : SecureStore.getItemAsync(DEVICE_KEY));
  let id = await read().catch(() => null);
  if (!id) {
    id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    try { if (Platform.OS === 'web') globalThis.localStorage?.setItem(DEVICE_KEY, id); else await SecureStore.setItemAsync(DEVICE_KEY, id); } catch { /* ohne Speicher gilt die ID nur für diese Sitzung */ }
  }
  deviceId = id;
  return id;
}
export async function clearSessionRaw(): Promise<void> {
  if (Platform.OS === 'web') { globalThis.localStorage?.removeItem(KEY); return; }
  await SecureStore.deleteItemAsync(KEY);
}
