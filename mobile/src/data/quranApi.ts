import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseSegments, WordTiming } from '../domain/duaClip';
import { audioUrl } from '../domain/quranSettings';
import { isIsolatedPreview } from './config';

/**
 * Übersetzungen und Rezitationen zur Laufzeit von der Quran.com-Schnittstelle (v4, ohne Schlüssel), README Abschnitt 14.
 * Der arabische Text liegt in der App; hier kommt nur, was urheberrechtlich nicht mitgeliefert wird.
 * Ergebnisse bleiben im Speicher und in AsyncStorage, damit gelesene Seiten auch offline wieder da sind.
 */
const API = 'https://api.quran.com/api/v4';

const memory = new Map<string, unknown>();

async function getJson<T>(url: string): Promise<T> {
  if (isIsolatedPreview) throw new Error('Übersetzung und Rezitation sind in dieser Vorschau nicht dabei. In der App gibt es beides.');
  let res: Response;
  try { res = await fetch(url, { headers: { Accept: 'application/json' } }); } catch { throw new Error('Keine Verbindung zu Quran.com. Bitte Internet prüfen.'); }
  if (!res.ok) throw new Error(`Quran.com antwortet nicht wie erwartet (${res.status}).`);
  return (await res.json()) as T;
}

/** Erst Speicher, dann Gerät, dann Netz. Netzfehler ohne gespeicherten Stand werden weitergereicht (keine stillen Fehler). */
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (memory.has(key)) return memory.get(key) as T;
  const fullKey = `dmz.qcache.${key}`;
  try {
    const raw = await AsyncStorage.getItem(fullKey);
    if (raw) { const v = JSON.parse(raw) as T; memory.set(key, v); return v; }
  } catch { /* kaputter Eintrag: neu laden */ }
  const v = await load();
  memory.set(key, v);
  AsyncStorage.setItem(fullKey, JSON.stringify(v)).catch((e) => console.warn('Koran-Zwischenspeicher voll oder nicht verfügbar', e));
  return v;
}

type VerseResp = { verses: { verse_key: string; translations?: { text: string }[] }[]; pagination: { total_pages: number } };

/** Übersetzung aller Verse einer Mushaf-Seite: Versschlüssel → HTML-Text der Schnittstelle. */
export function pageTranslations(page: number, translationId: string): Promise<Record<string, string>> {
  return cached(`t${translationId}.p${page}`, async () => {
    const out: Record<string, string> = {};
    for (let p = 1, total = 1; p <= total; p++) {
      const d = await getJson<VerseResp>(`${API}/verses/by_page/${page}?translations=${translationId}&fields=verse_key&per_page=50&page=${p}`);
      total = d.pagination.total_pages;
      for (const v of d.verses) out[v.verse_key] = v.translations?.[0]?.text ?? '';
    }
    return out;
  });
}

/** Übersetzung einzelner Verse (Bittgebete). */
export async function verseTranslations(keys: string[], translationId: string): Promise<Record<string, string>> {
  const entries = await Promise.all(keys.map((k) => cached(`t${translationId}.v${k}`, async () => {
    const d = await getJson<{ verse: { translations?: { text: string }[] } }>(`${API}/verses/by_key/${k}?translations=${translationId}&fields=verse_key`);
    return d.verse.translations?.[0]?.text ?? '';
  }).then((t) => [k, t] as const)));
  return Object.fromEntries(entries);
}

/** Aufnahme eines Verses: volle URL und Wort-Zeitmarken (leer, wenn die Schnittstelle keine liefert). */
export type VerseAudio = { url: string; words: WordTiming[] };

/** Aufnahmen eines Rezitators für eine Seite: Versschlüssel → volle URL und Wort-Zeitmarken (für die mitlaufende Markierung). */
export function pageAudio(page: number, reciterId: string): Promise<Record<string, VerseAudio>> {
  return cached(`as${reciterId}.p${page}`, async () => {
    const out: Record<string, VerseAudio> = {};
    for (let p = 1, total = 1; p <= total; p++) {
      const d = await getJson<{ audio_files: { verse_key: string; url: string; segments?: unknown }[]; pagination: { total_pages: number } }>(`${API}/recitations/${reciterId}/by_page/${page}?fields=segments&per_page=50&page=${p}`);
      total = d.pagination.total_pages;
      for (const a of d.audio_files) out[a.verse_key] = { url: audioUrl(a.url), words: parseSegments(a.segments) };
    }
    return out;
  });
}

/** Aufnahme eines Verses mit Wort-Zeitmarken (für Bittgebete, die mitten im Vers beginnen oder enden). */
export function verseAudio(key: string, reciterId: string): Promise<VerseAudio> {
  return cached(`as${reciterId}.v${key}`, async () => {
    const d = await getJson<{ audio_files: { verse_key: string; url: string; segments?: unknown }[] }>(`${API}/recitations/${reciterId}/by_ayah/${key}?fields=segments`);
    const f = d.audio_files.find((a) => a.verse_key === key) ?? d.audio_files[0];
    if (!f) throw new Error('Für diesen Vers gibt es keine Aufnahme.');
    return { url: audioUrl(f.url), words: parseSegments(f.segments) };
  });
}
