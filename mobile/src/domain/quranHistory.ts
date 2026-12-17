import { parseRef } from './quran';

/**
 * Leseverlauf und Lesezeichen im Koran (rein, ohne React Native).
 * Verlauf: zuletzt gelesene Seiten, jede Seite nur einmal, neueste oben.
 * Lesezeichen: benannte Seiten, lassen sich umbenennen, verschieben und löschen.
 */
export type HistoryEntry = { page: number; at: string /* ISO */ };
export type Bookmark = { id: string; name: string; page: number; at: string };
export type QuranLog = { history: HistoryEntry[]; bookmarks: Bookmark[] };

export const EMPTY_QURAN_LOG: QuranLog = { history: [], bookmarks: [] };
/** Nur die letzten fünf Seiten, damit die Liste kurz bleibt (Wunsch aus der Gemeinde). */
export const MAX_HISTORY = 5;
export const MAX_BOOKMARKS = 100;
export const MAX_BOOKMARK_NAME = 60;
const PAGES = 604;

const validPage = (p: unknown): p is number => typeof p === 'number' && Number.isInteger(p) && p >= 1 && p <= PAGES;
const validIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s));

/** Leerer Name wird zu „Seite {page}“ (deutscher Quelltext; die Anzeige übersetzt selbst). */
export const bookmarkName = (name: string, page: number): string => name.trim().slice(0, MAX_BOOKMARK_NAME) || `Seite ${page}`;

/** Seite besucht: steht sie schon im Verlauf, wandert sie nach oben. Höchstens MAX_HISTORY (5) Einträge; ältere gespeicherte Stände werden beim Lesen gekürzt. */
export function addVisit(log: QuranLog, page: number, nowIso: string): QuranLog {
  if (!validPage(page)) return log;
  const history = [{ page, at: nowIso }, ...log.history.filter((h) => h.page !== page)].slice(0, MAX_HISTORY);
  return { ...log, history };
}

/** Neues Lesezeichen oben einfügen; höchstens 100 (die ältesten fallen weg). */
export function addBookmark(log: QuranLog, name: string, page: number, nowIso: string, id: string): QuranLog {
  if (!validPage(page)) return log;
  const b: Bookmark = { id, name: bookmarkName(name, page), page, at: nowIso };
  return { ...log, bookmarks: [b, ...log.bookmarks.filter((x) => x.id !== id)].slice(0, MAX_BOOKMARKS) };
}

export function renameBookmark(log: QuranLog, id: string, name: string): QuranLog {
  return { ...log, bookmarks: log.bookmarks.map((b) => (b.id === id ? { ...b, name: bookmarkName(name, b.page) } : b)) };
}

/** Lesezeichen auf eine andere Seite setzen („Hierher verschieben“); es wandert nach oben. */
export function moveBookmark(log: QuranLog, id: string, page: number, nowIso: string): QuranLog {
  const b = log.bookmarks.find((x) => x.id === id);
  if (!b || !validPage(page)) return log;
  return { ...log, bookmarks: [{ ...b, page, at: nowIso }, ...log.bookmarks.filter((x) => x.id !== id)] };
}

export function removeBookmark(log: QuranLog, id: string): QuranLog {
  return { ...log, bookmarks: log.bookmarks.filter((b) => b.id !== id) };
}

/** Gespeicherten Stand lesen; Unbrauchbares wird verworfen statt die App zu stören. */
export function parseQuranLog(raw: string | null): QuranLog {
  if (!raw) return EMPTY_QURAN_LOG;
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return EMPTY_QURAN_LOG; }
  if (!data || typeof data !== 'object') return EMPTY_QURAN_LOG;
  const d = data as { history?: unknown; bookmarks?: unknown };
  const seen = new Set<number>();
  const history: HistoryEntry[] = [];
  for (const h of Array.isArray(d.history) ? d.history : []) {
    const e = h as Partial<HistoryEntry> | null;
    if (!e || !validPage(e.page) || !validIso(e.at) || seen.has(e.page)) continue;
    seen.add(e.page);
    history.push({ page: e.page, at: e.at });
  }
  const ids = new Set<string>();
  const bookmarks: Bookmark[] = [];
  for (const x of Array.isArray(d.bookmarks) ? d.bookmarks : []) {
    const b = x as Partial<Bookmark> | null;
    if (!b || typeof b.id !== 'string' || !b.id || ids.has(b.id) || !validPage(b.page) || !validIso(b.at) || typeof b.name !== 'string') continue;
    ids.add(b.id);
    bookmarks.push({ id: b.id, name: bookmarkName(b.name, b.page), page: b.page, at: b.at });
  }
  return { history: history.slice(0, MAX_HISTORY), bookmarks: bookmarks.slice(0, MAX_BOOKMARKS) };
}

/**
 * Erster Vers jedes Hizb (60 Hälften der 30 Juz; Quelle: Quran.com-Schnittstelle v4, `hizbs`, abgerufen 16.12.2026).
 * Jeder ungerade Hizb beginnt mit einem Juz (gleich `JUZ_START` in quranPages.ts).
 */
export const HIZB_START = ['1:1', '2:75', '2:142', '2:203', '2:253', '3:15', '3:93', '3:171', '4:24', '4:88', '4:148', '5:27', '5:82', '6:36', '6:111', '7:1', '7:88', '7:171', '8:41', '9:34', '9:93', '10:26', '11:6', '11:84', '12:53', '13:19', '15:1', '16:51', '17:1', '17:99', '18:75', '20:1', '21:1', '22:1', '23:1', '24:21', '25:21', '26:111', '27:56', '28:51', '29:46', '31:22', '33:31', '34:24', '36:28', '37:145', '39:32', '40:41', '41:47', '43:24', '46:1', '48:18', '51:31', '55:1', '58:1', '62:1', '67:1', '72:1', '78:1', '87:1'];
const HIZB_REFS = HIZB_START.map((k) => parseRef(k)!);

/** Hizb (1–60), in dem ein Vers steht. */
export function hizbOf(surah: number, ayah: number): number {
  let h = 1;
  HIZB_REFS.forEach((r, i) => { if (surah > r.surah || (surah === r.surah && ayah >= r.ayah)) h = i + 1; });
  return h;
}
