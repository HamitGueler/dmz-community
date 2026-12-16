import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_SETTINGS, parseSettings, Settings } from '../domain/settings';
export * from '../domain/settings';

const KEY = 'dmz.settings';

type Ctx = { settings: Settings; ready: boolean; update: (patch: (s: Settings) => Settings) => void };
const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => setSettings(parseSettings(raw))).catch(() => undefined).finally(() => setReady(true));
  }, []);
  const update = useCallback((patch: (s: Settings) => Settings) => {
    setSettings((old) => { const next = patch(old); AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined); return next; });
  }, []);
  const value = useMemo(() => ({ settings, ready, update }), [settings, ready, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const c = useContext(SettingsContext);
  if (!c) throw new Error('useSettings braucht den SettingsProvider');
  return c;
}
