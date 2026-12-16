import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BackHandler } from 'react-native';
import { TabName } from '../components/TabBar';
import type { DuaCategory } from '../domain/duas';

/** Schlanke Navigation ohne zusätzliche Bibliothek: sechs Reiter plus ein Stapel für Unterseiten. */
export type Route =
  | { name: 'login'; mode?: 'login' | 'register' }
  | { name: 'admin' }
  | { name: 'post'; id?: string; kind?: 'news' | 'event' | 'family' | 'condolence' }
  | { name: 'campaign'; id?: string }
  | { name: 'location' }
  | { name: 'postDetail'; id: string }
  | { name: 'campaignDetail'; id: string }
  | { name: 'errors' }
  | { name: 'donateForm'; amount?: number }
  | { name: 'surah'; n: number; page?: number }
  | { name: 'dua'; id: string; cat?: DuaCategory }
  | { name: 'members' };

type Nav = { tab: TabName; stack: Route[]; switchTab: (t: TabName) => void; push: (r: Route) => void; pop: () => void; reset: () => void };
const NavContext = createContext<Nav | null>(null);

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [tab, setTab] = useState<TabName>('start');
  const [stack, setStack] = useState<Route[]>([]);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 0) { pop(); return true; }
      if (tab !== 'start') { setTab('start'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop]);

  const value = useMemo<Nav>(() => ({
    tab, stack, pop,
    switchTab: (t) => { setStack([]); setTab(t); },
    push: (r) => setStack((s) => [...s, r]),
    reset: () => setStack([]),
  }), [tab, stack, pop]);
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('useNav braucht den NavigationProvider');
  return n;
}
