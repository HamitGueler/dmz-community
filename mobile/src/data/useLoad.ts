import { useCallback, useEffect, useRef, useState } from 'react';

export type LoadState<T> = { data: T | null; error: string | null; loading: boolean; refreshing: boolean; reload: () => void; refresh: () => void };

/** Lädt Daten mit Lade- und Fehlerzustand; lädt neu, wenn sich `deps` ändern. Fehler werden angezeigt, nie verschluckt. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): LoadState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const run = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const exec = useCallback(async (mode: 'load' | 'refresh') => {
    const id = ++run.current;
    if (mode === 'load') setLoading(true); else setRefreshing(true);
    try {
      const result = await fnRef.current();
      if (id !== run.current) return;
      setData(result); setError(null);
    } catch (e) {
      if (id !== run.current) return;
      setError(e instanceof Error ? e.message : 'Unbekannter Fehler.');
    } finally {
      if (id === run.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void exec('load'); }, deps);
  return { data, error, loading, refreshing, reload: () => void exec('load'), refresh: () => void exec('refresh') };
}
