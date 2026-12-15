import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { ColorMode, Colors, palettes } from './index';

/** „System“ folgt dem Handy (README, Abschnitt 3); Hell und Dunkel überschreiben das auf diesem Gerät. */
export type Appearance = 'system' | 'light' | 'dark';
const KEY = 'dmz.appearance';

type Ctx = { appearance: Appearance; setAppearance: (a: Appearance) => void; mode: ColorMode; colors: Colors };
const AppearanceContext = createContext<Ctx | null>(null);

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearanceState] = useState<Appearance>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === 'light' || v === 'dark' || v === 'system') setAppearanceState(v);
    }).catch(() => undefined); // Ohne gespeicherte Wahl bleibt „System“; kein Grund, die App zu stoppen.
  }, []);

  const value = useMemo<Ctx>(() => {
    const mode: ColorMode = appearance === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance;
    return {
      appearance, mode, colors: palettes[mode],
      setAppearance: (a) => { setAppearanceState(a); AsyncStorage.setItem(KEY, a).catch(() => undefined); },
    };
  }, [appearance, system]);

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useTheme(): Ctx {
  const c = useContext(AppearanceContext);
  if (!c) throw new Error('useTheme braucht den AppearanceProvider');
  return c;
}
