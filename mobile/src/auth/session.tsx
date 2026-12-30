import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Api } from '../data/api';
import { API_URL, isDemo } from '../data/config';
import { createDemoApi } from '../data/demoApi';
import { setErrorReporter } from '../data/errorReport';
import { setUsageSender } from '../data/usage';
import { createHttpApi } from '../data/httpApi';
import { clearSessionRaw, loadSessionRaw, saveSessionRaw } from '../data/storage';
import { Profile, Session } from '../domain/types';

type Ctx = {
  api: Api;
  profile: Profile | null;
  ready: boolean;
  /** Zählt hoch, wenn sich Anmeldung oder Freischaltung ändern; Screens laden dann neu. */
  epoch: number;
  signIn: (s: Session) => Promise<void>;
  signOut: () => Promise<void>;
  /** Status beim Server nachfragen (z. B. nach Freischaltung). */
  refresh: () => Promise<void>;
};
const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const tokenRef = useRef<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [epoch, setEpoch] = useState(0);

  const signOut = useCallback(async () => {
    tokenRef.current = null; setProfile(null); setEpoch((e) => e + 1);
    await clearSessionRaw().catch(() => undefined);
  }, []);

  const api = useMemo<Api>(() => isDemo
    ? createDemoApi(() => tokenRef.current)
    : createHttpApi({ baseUrl: API_URL!, getToken: () => tokenRef.current, onUnauthorized: () => { void signOut(); } }), [signOut]);

  useEffect(() => {
    (async () => {
      try {
        const raw = await loadSessionRaw();
        if (raw) {
          const s = JSON.parse(raw) as Session;
          tokenRef.current = s.token;
          // Status frisch vom Server: Freischaltung oder Sperre gelten sofort.
          try { setProfile(await api.me()); } catch { if (tokenRef.current) setProfile(s.profile); }
        }
      } catch { /* gespeicherte Sitzung unlesbar: abgemeldet starten */ }
      setReady(true); setEpoch((e) => e + 1);
    })();
  }, [api]);

  const signIn = useCallback(async (s: Session) => {
    tokenRef.current = s.token; setProfile(s.profile); setEpoch((e) => e + 1);
    await saveSessionRaw(JSON.stringify(s)).catch(() => undefined);
  }, []);

  const refresh = useCallback(async () => {
    if (!tokenRef.current) return;
    const p = await api.me();
    setProfile((old) => { if (old?.status !== p.status || old?.role !== p.role) setEpoch((e) => e + 1); return p; });
  }, [api]);

  useEffect(() => { setErrorReporter(isDemo ? null : api.reportError); return () => setErrorReporter(null); }, [api]);
  // Nutzungszähler gehen auch im Demo-Modus an die (lokale) Demo-Verwaltung, damit man die Rubrik dort ausprobieren kann.
  useEffect(() => { setUsageSender(api.sendUsage); return () => setUsageSender(null); }, [api]);
  const value = useMemo(() => ({ api, profile, ready, epoch, signIn, signOut, refresh }), [api, profile, ready, epoch, signIn, signOut, refresh]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Ctx {
  const c = useContext(SessionContext);
  if (!c) throw new Error('useSession braucht den SessionProvider');
  return c;
}
