import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { DEFAULT_QURAN_SETTINGS, parseQuranSettings, QuranSettings } from '../domain/quranSettings';

/** Kleiner Speicher für die Koran-Einstellungen, ohne eigenen Provider (betrifft nur den Reiter Lesen). */
const KEY = 'dmz.quran';
let state: QuranSettings = DEFAULT_QURAN_SETTINGS;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(KEY).then((raw) => { state = parseQuranSettings(raw); emit(); })
    .catch((e) => console.warn('Koran-Einstellungen konnten nicht gelesen werden', e));
}

export function updateQuranSettings(patch: Partial<QuranSettings>) {
  state = { ...state, ...patch };
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch((e) => console.warn('Koran-Einstellungen konnten nicht gespeichert werden', e));
}

export function useQuranSettings(): QuranSettings {
  load();
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
}
