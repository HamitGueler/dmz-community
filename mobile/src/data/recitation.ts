import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PAGE_COUNT, versesOnPage } from '../domain/quranPages';
import { wordAt, WordTiming } from '../domain/duaClip';
import { pageAudio } from './quranApi';

export type Recitation = {
  current: string | null;
  /** Wort (ab 1) im laufenden Vers, das gerade gesprochen wird; null ohne Zeitmarken oder zwischen Wörtern. */
  word: number | null; page: number | null; playing: boolean; loading: boolean; error: string | null;
  start: (page: number, fromKey?: string) => void; toggle: () => void; stop: () => void;
};

/**
 * Vers-für-Vers-Wiedergabe eines Rezitators. Am Seitenende geht es auf der nächsten Seite weiter;
 * `onPage` meldet den Seitenwechsel, damit die Ansicht mitblättert.
 */
export function useRecitation(reciterId: string, onPage: (page: number) => void): Recitation {
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const [current, setCurrent] = useState<string | null>(null);
  const [page, setPage] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<{ key: string; url: string; words: WordTiming[] }[]>([]);
  const index = useRef(-1);
  const finishedFor = useRef<string | null>(null);
  const armedAt = useRef(0);
  const onPageRef = useRef(onPage);
  onPageRef.current = onPage;

  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true }).catch((e) => console.warn('Audiomodus nicht gesetzt', e)); }, []);

  const playAt = useCallback((i: number) => {
    const item = queue.current[i];
    if (!item) return;
    index.current = i;
    finishedFor.current = null;
    armedAt.current = Date.now();
    setCurrent(item.key);
    player.replace({ uri: item.url });
    player.play();
  }, [player]);

  const start = useCallback((p: number, fromKey?: string) => {
    setLoading(true); setError(null);
    pageAudio(p, reciterId)
      .then((files) => {
        queue.current = versesOnPage(p).filter((v) => files[v.key]).map((v) => ({ key: v.key, url: files[v.key].url, words: files[v.key].words }));
        if (queue.current.length === 0) throw new Error('Für diese Seite gibt es keine Aufnahme.');
        setPage(p);
        playAt(Math.max(0, fromKey ? queue.current.findIndex((q) => q.key === fromKey) : 0));
      })
      .catch((e) => { setError(e instanceof Error ? e.message : 'Die Aufnahme konnte nicht geladen werden.'); })
      .finally(() => setLoading(false));
  }, [reciterId, playAt]);

  // Nächster Vers, wenn einer zu Ende ist (didJustFinish kann mehrfach kommen, daher je Vers nur einmal).
  // Direkt nach dem Wechsel kann noch das Ende des vorigen Verses gemeldet werden; das würde einen Vers überspringen.
  useEffect(() => {
    if (!status.didJustFinish || !current || finishedFor.current === current || Date.now() - armedAt.current < 500) return;
    finishedFor.current = current;
    if (index.current + 1 < queue.current.length) playAt(index.current + 1);
    else if (page && page < PAGE_COUNT) { onPageRef.current(page + 1); start(page + 1); }
    else { setCurrent(null); setPage(null); }
  }, [status.didJustFinish, current, page, playAt, start]);

  const toggle = useCallback(() => { if (status.playing) player.pause(); else if (current) player.play(); }, [status.playing, current, player]);
  const stop = useCallback(() => { player.pause(); setCurrent(null); setPage(null); queue.current = []; index.current = -1; }, [player]);

  // Zeitmarken gehören zum laufenden Vers; kurz nach dem Wechsel kann currentTime noch vom vorigen stammen, dann passt meist kein Wort.
  const item = index.current >= 0 ? queue.current[index.current] : undefined;
  const word = current && item && item.key === current && item.words.length ? wordAt(item.words, status.currentTime * 1000) : null;
  return { current, word, page, playing: status.playing, loading: loading || (status.isBuffering && !!current), error, start, toggle, stop };
}
