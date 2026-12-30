import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { TabName } from '../components/TabBar';
import type { DuaCategory } from '../domain/duas';
import type { SpecialDay } from '../domain/types';

/** Schlanke Navigation ohne zusätzliche Bibliothek: sechs Reiter plus ein Stapel für Unterseiten. */
export type Route =
  | { name: 'login'; mode?: 'login' | 'register' }
  | { name: 'admin' }
  | { name: 'post'; id?: string; kind?: 'news' | 'event' | 'family' | 'condolence' }
  | { name: 'campaign'; id?: string }
  | { name: 'poll'; id?: string }
  | { name: 'challenge'; id?: string }
  | { name: 'challengeDetail'; id: string }
  | { name: 'location' }
  | { name: 'postDetail'; id: string }
  | { name: 'campaignDetail'; id: string }
  | { name: 'errors' }
  | { name: 'usage' }
  /** Spendenformular; `monthly` = freiwillige App-Unterstützung (Rhythmus „Monatlich“ vorausgewählt). */
  | { name: 'donateForm'; amount?: number; monthly?: boolean }
  | { name: 'support' }
  /** Verwaltung: Statistik „Unterstützer“ (Admin und Kasse). */
  | { name: 'supportStats' }
  | { name: 'surah'; n: number; page?: number }
  | { name: 'dua'; id: string; cat?: DuaCategory }
  | { name: 'members' }
  /** Profil als Unterseite, wenn die untere Leiste ohne Profil-Reiter läuft (Wahlpunkt B). */
  | { name: 'profile' }
  | { name: 'specialDay'; day: SpecialDay; when: 'Heute' | 'Morgen' };

/** Rückfrage vor dem Verlassen (z. B. ungespeichertes Formular): gibt true zurück, wenn sie das Zurück selbst übernimmt. */
type BackGuard = () => boolean;
type Nav = { tab: TabName; stack: Route[]; switchTab: (t: TabName) => void; push: (r: Route) => void; pop: () => void; reset: () => void; setBackGuard: (g: BackGuard | null) => void };
const NavContext = createContext<Nav | null>(null);

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [tab, setTab] = useState<TabName>('start');
  const [stack, setStack] = useState<Route[]>([]);
  const guard = useRef<BackGuard | null>(null);
  const pop = useCallback(() => { guard.current = null; setStack((s) => s.slice(0, -1)); }, []);
  const setBackGuard = useCallback((g: BackGuard | null) => { guard.current = g; }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 0) { if (guard.current?.()) return true; pop(); return true; }
      if (tab !== 'start') { setTab('start'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop]);

  const value = useMemo<Nav>(() => ({
    tab, stack, pop, setBackGuard,
    switchTab: (t) => { guard.current = null; setStack([]); setTab(t); },
    push: (r) => { guard.current = null; setStack((s) => [...s, r]); },
    reset: () => { guard.current = null; setStack([]); },
  }), [tab, stack, pop, setBackGuard]);
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('useNav braucht den NavigationProvider');
  return n;
}
