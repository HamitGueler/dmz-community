import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PAGE_COUNT, versesOnPage } from '../domain/quranPages';
import { pageAudio } from './quranApi';

export type Recitation = {
  current: string | null; page: number | null; playing: boolean; loading: boolean; error: string | null;
  start: (page: number, fromKey?: string) => void; toggle: () => void; stop: () => void;
};

/**
 * Vers-für-Vers-Wiedergabe eines Rezitators. Am Seitenende geht es auf der nächsten Seite weiter;
 * `onPage` meldet den Seitenwechsel, damit die Ansicht mitblättert.
 */
export function useRecitation(reciterId: string, onPage: (page: number) => void): Recitation {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [current, setCurrent] = useState<string | null>(null);
  const [page, setPage] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<{ key: string; url: string }[]>([]);
  const index = useRef(-1);
  const finishedFor = useRef<string | null>(null);
  const onPageRef = useRef(onPage);
  onPageRef.current = onPage;

  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true }).catch((e) => console.warn('Audiomodus nicht gesetzt', e)); }, []);

  const playAt = useCallback((i: number) => {
    const item = queue.current[i];
    if (!item) return;
    index.current = i;
    finishedFor.current = null;
    setCurrent(item.key);
    player.replace({ uri: item.url });
    player.play();
  }, [player]);

  const start = useCallback((p: number, fromKey?: string) => {
    setLoading(true); setError(null);
    pageAudio(p, reciterId)
      .then((files) => {
        queue.current = versesOnPage(p).filter((v) => files[v.key]).map((v) => ({ key: v.key, url: files[v.key] }));
        if (queue.current.length === 0) throw new Error('Für diese Seite gibt es keine Aufnahme.');
        setPage(p);
        playAt(Math.max(0, fromKey ? queue.current.findIndex((q) => q.key === fromKey) : 0));
      })
      .catch((e) => { setError(e instanceof Error ? e.message : 'Die Aufnahme konnte nicht geladen werden.'); })
      .finally(() => setLoading(false));
  }, [reciterId, playAt]);

  // Nächster Vers, wenn einer zu Ende ist (didJustFinish kann mehrfach kommen, daher je Vers nur einmal).
  useEffect(() => {
    if (!status.didJustFinish || !current || finishedFor.current === current) return;
    finishedFor.current = current;
    if (index.current + 1 < queue.current.length) playAt(index.current + 1);
    else if (page && page < PAGE_COUNT) { onPageRef.current(page + 1); start(page + 1); }
    else { setCurrent(null); setPage(null); }
  }, [status.didJustFinish, current, page, playAt, start]);

  const toggle = useCallback(() => { if (status.playing) player.pause(); else if (current) player.play(); }, [status.playing, current, player]);
  const stop = useCallback(() => { player.pause(); setCurrent(null); setPage(null); queue.current = []; index.current = -1; }, [player]);

  return { current, page, playing: status.playing, loading: loading || (status.isBuffering && !!current), error, start, toggle, stop };
}
