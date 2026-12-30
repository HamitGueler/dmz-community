import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Was nur auf diesem Gerät gespeichert wird (README, Abschnitt 19): der noch nicht eingetragene Stand des Tippzählers
 * (damit nichts verloren geht, wenn die App geschlossen wird) und welche Ziele hier schon gefeiert wurden.
 */
const TAPS = 'dmz.challengeTaps';
const CELEBRATED = 'dmz.challengeCelebrated';

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try { const raw = await AsyncStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}

export async function loadTaps(challengeId: string): Promise<number> {
  const map = await readJson<Record<string, number>>(TAPS, {});
  const n = map[challengeId];
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export async function saveTaps(challengeId: string, count: number): Promise<void> {
  const map = await readJson<Record<string, number>>(TAPS, {});
  if (count > 0) map[challengeId] = count; else delete map[challengeId];
  await AsyncStorage.setItem(TAPS, JSON.stringify(map)).catch(() => undefined);
}

/** true, wenn dieses Ziel auf dem Gerät noch nicht gefeiert wurde; merkt es sich gleichzeitig. */
export async function claimCelebration(key: string): Promise<boolean> {
  const list = await readJson<string[]>(CELEBRATED, []);
  if (list.includes(key)) return false;
  await AsyncStorage.setItem(CELEBRATED, JSON.stringify([...list, key].slice(-50))).catch(() => undefined);
  return true;
}
