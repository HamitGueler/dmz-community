import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import * as H from '../domain/quranHistory';
import { EMPTY_QURAN_LOG, parseQuranLog, QuranLog } from '../domain/quranHistory';

/** Speicher für Leseverlauf und Lesezeichen im Koran (Muster wie data/quranSettings.ts). */
const KEY = 'dmz.quranlog';
let state: QuranLog = EMPTY_QURAN_LOG;
let loaded = false;
let hydrated = false;
let pending: ((s: QuranLog) => QuranLog)[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function persist() {
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch((e) => console.warn('Koran-Verlauf konnte nicht gespeichert werden', e));
}

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(KEY).then((raw) => {
    // Änderungen, die vor dem Laden passiert sind, auf den gespeicherten Stand anwenden statt ihn zu überschreiben.
    state = pending.reduce((s, f) => f(s), parseQuranLog(raw));
  }).catch((e) => console.warn('Koran-Verlauf konnte nicht gelesen werden', e)).finally(() => {
    hydrated = true;
    if (pending.length) persist();
    pending = [];
    emit();
  });
}

function apply(f: (s: QuranLog) => QuranLog) {
  load();
  state = f(state);
  emit();
  if (hydrated) persist(); else pending.push(f);
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const now = () => new Date().toISOString();

export const recordVisit = (page: number) => apply((s) => H.addVisit(s, page, now()));
export const saveBookmark = (name: string, page: number) => apply((s) => H.addBookmark(s, name, page, now(), newId()));
export const renameBookmark = (id: string, name: string) => apply((s) => H.renameBookmark(s, id, name));
export const moveBookmark = (id: string, page: number) => apply((s) => H.moveBookmark(s, id, page, now()));
export const deleteBookmark = (id: string) => apply((s) => H.removeBookmark(s, id));

export function useQuranLog(): QuranLog {
  load();
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
}
