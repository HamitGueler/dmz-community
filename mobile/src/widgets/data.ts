import AsyncStorage from '@react-native-async-storage/async-storage';
import { Api } from '../data/api';
import { API_URL, isDemo } from '../data/config';
import { createDemoApi } from '../data/demoApi';
import { createHttpApi } from '../data/httpApi';
import { localPrayerTimes } from '../data/localCalc';
import { loadSessionRaw } from '../data/storage';
import { parseSettings } from '../domain/settings';
import { dayKey } from '../domain/time';
import { buildWidgetModel, duaWidgetPart, parseWidgetModel, upcomingEvents, WidgetDua, WidgetModel } from '../domain/widgets';
import { duaOfDay, duaTranslation } from '../domain/duas';
import { parseQuranSettings, translationInfo } from '../domain/quranSettings';
import { verseTranslations } from '../data/quranApi';
import { deviceLocale, resolveLang, setLang } from '../i18n/lang';

/**
 * Daten für die Widgets (README, Abschnitt 15). Gebetszeiten rechnet das Handy selbst (Standort aus den Einstellungen),
 * Spendenaktion und Termine kommen über dieselbe Api wie in der App. Fällt der Server aus, bleibt der letzte Stand stehen.
 */
const SETTINGS_KEY = 'dmz.settings'; // wie src/data/settings.tsx
const SNAPSHOT_KEY = 'dmz.widgets';
const QURAN_KEY = 'dmz.quran'; // wie src/data/quranSettings.ts
const EVENT_DAYS = 60;
const TIMEOUT_MS = 8000;

const withTimeout = <T,>(p: Promise<T>): Promise<T> =>
  Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Zeitüberschreitung')), TIMEOUT_MS))]);

/** Api für den Hintergrund (Widget ohne geöffnete App): mit gespeicherter Anmeldung, damit Mitglieder auch Mitglieder-Termine sehen. */
async function backgroundApi(): Promise<Api> {
  let token: string | null = null;
  try { const raw = await loadSessionRaw(); token = raw ? (JSON.parse(raw) as { token?: string }).token ?? null : null; } catch { token = null; }
  return isDemo ? createDemoApi(() => token) : createHttpApi({ baseUrl: API_URL!, getToken: () => token, onUnauthorized: () => undefined });
}

/**
 * Bittgebet des Tages mit Übersetzung nach den Leseeinstellungen (ohne gewählte Übersetzung: Deutsch, Bubenheim/Elyas).
 * Ohne Netz: der gespeicherte Stand desselben Tages, sonst die Umschrift.
 */
async function duaPart(todayKey: string, previous: WidgetModel | null): Promise<WidgetDua> {
  const dua = duaOfDay(todayKey);
  const settings = parseQuranSettings(await AsyncStorage.getItem(QURAN_KEY).catch(() => null));
  const id = settings.translation === '0' ? '27' : settings.translation;
  try {
    const byVerse = await withTimeout(verseTranslations(Array.from(new Set(dua.segments.map((x) => x.ref))), id));
    return duaWidgetPart(dua, todayKey, duaTranslation(dua, byVerse, translationInfo(id).lang || 'de').text);
  } catch (e) {
    console.warn('Widget: Übersetzung des Tagesgebets nicht geladen', e);
    const old = previous?.dua;
    return old && old.id === dua.id && old.date === todayKey && old.translated ? old : duaWidgetPart(dua, todayKey, null);
  }
}

export async function loadSnapshot(): Promise<WidgetModel | null> {
  return parseWidgetModel(await AsyncStorage.getItem(SNAPSHOT_KEY).catch(() => null));
}

/** Aktuellen Stand berechnen und speichern. `api` aus der App, sonst eine eigene für den Hintergrund. */
export async function computeWidgetModel(api?: Api, now: number = Date.now()): Promise<WidgetModel> {
  const settings = parseSettings(await AsyncStorage.getItem(SETTINGS_KEY).catch(() => null));
  // Ohne geöffnete App läuft hier ein eigener JS-Kontext: Sprache aus den Einstellungen setzen, damit Datum, Quelle und Namen passen.
  setLang(resolveLang(settings.language, deviceLocale()));
  const at = { lat: settings.location.lat, lon: settings.location.lon };
  const todayKey = dayKey(new Date(now).toISOString());
  const tomorrowKey = dayKey(new Date(now + 24 * 3600_000).toISOString());
  const [today, tomorrow] = await Promise.all([localPrayerTimes(todayKey, at), localPrayerTimes(tomorrowKey, at)]);

  const previous = await loadSnapshot();
  const a = api ?? await backgroundApi();
  const [campaigns, events] = await Promise.allSettled([
    withTimeout(a.campaigns()),
    withTimeout(a.events(new Date(now).toISOString(), new Date(now + EVENT_DAYS * 24 * 3600_000).toISOString())),
  ]);
  if (campaigns.status === 'rejected') console.warn('Widget: Spendenaktionen nicht geladen, letzter Stand bleibt', campaigns.reason);
  if (events.status === 'rejected') console.warn('Widget: Termine nicht geladen, letzter Stand bleibt', events.reason);

  const model = buildWidgetModel({
    now, placeName: settings.location.name, today, tomorrow,
    campaigns: campaigns.status === 'fulfilled' ? campaigns.value : null,
    events: events.status === 'fulfilled' ? events.value : null,
  });
  // Bei Netzfehlern den letzten bekannten Stand behalten statt „keine Termine“ zu zeigen.
  const merged: WidgetModel = {
    ...model,
    dua: await duaPart(todayKey, previous),
    campaign: campaigns.status === 'fulfilled' ? model.campaign : previous?.campaign ?? null,
    events: events.status === 'fulfilled' ? model.events : upcomingEvents(previous?.events ?? [], now),
  };
  await AsyncStorage.setItem(SNAPSHOT_KEY, JSON.stringify(merged)).catch((e) => console.warn('Widget-Stand nicht gespeichert', e));
  return merged;
}
