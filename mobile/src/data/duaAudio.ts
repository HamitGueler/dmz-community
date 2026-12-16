import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { parseRef } from '../domain/quran';
import { pageOf } from '../domain/quranPages';
import { pageAudio } from './quranApi';

export type DuaAudio = {
  current: string | null; playing: boolean; loading: boolean; error: string | null;
  play: () => void; toggle: () => void; stop: () => void;
};

/**
 * Spielt die Verse eines Bittgebets nacheinander (vom ersten bis zum letzten Abschnitt) mit dem gewählten Rezitator.
 * Quran.com liefert nur ganze Verse; ein Zuschnitt mitten im Vers wird nicht vorgetäuscht. Stoppt beim Verlassen.
 */
export function useDuaAudio(refs: string[], reciterId: string): DuaAudio {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [current, setCurrent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef<{ key: string; url: string }[]>([]);
  const index = useRef(-1);
  const finishedFor = useRef<string | null>(null);
  const run = useRef(0);
  const refsKey = refs.join(',');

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

  const stop = useCallback(() => {
    run.current++;
    try { player.pause(); } catch (e) { console.warn('Wiedergabe nicht angehalten', e); }
    setCurrent(null); setLoading(false); queue.current = []; index.current = -1;
  }, [player]);

  const play = useCallback(() => {
    const id = ++run.current;
    const keys = refsKey.split(',').filter(Boolean);
    setLoading(true); setError(null);
    Promise.resolve()
      .then(() => {
        const pages = Array.from(new Set(keys.map((k) => { const r = parseRef(k); if (!r) throw new Error(`Unbekannter Vers ${k}`); return pageOf(r.surah, r.ayah); })));
        return Promise.all(pages.map((p) => pageAudio(p, reciterId)));
      })
      .then((all) => {
        if (id !== run.current) return;
        const files = Object.assign({}, ...all) as Record<string, string>;
        queue.current = keys.filter((k) => files[k]).map((k) => ({ key: k, url: files[k] }));
        if (queue.current.length === 0) throw new Error('Für dieses Bittgebet gibt es keine Aufnahme.');
        playAt(0);
      })
      .catch((e) => { if (id === run.current) setError(e instanceof Error ? e.message : 'Die Aufnahme konnte nicht geladen werden.'); })
      .finally(() => { if (id === run.current) setLoading(false); });
  }, [refsKey, reciterId, playAt]);

  // Nächster Vers, wenn einer zu Ende ist (didJustFinish kann mehrfach kommen, daher je Vers nur einmal).
  useEffect(() => {
    if (!status.didJustFinish || !current || finishedFor.current === current) return;
    finishedFor.current = current;
    if (index.current + 1 < queue.current.length) playAt(index.current + 1);
    else { setCurrent(null); index.current = -1; }
  }, [status.didJustFinish, current, playAt]);

  // Anderes Gebet oder anderer Rezitator: laufende Wiedergabe beenden. Beim Verlassen gibt expo-audio den Player frei;
  // späte Antworten der Schnittstelle werden über `run` verworfen.
  useEffect(() => { stop(); }, [refsKey, reciterId, stop]);
  useEffect(() => () => { run.current++; }, []);

  const toggle = useCallback(() => { if (status.playing) player.pause(); else if (current) player.play(); else play(); }, [status.playing, current, player, play]);

  return { current, playing: status.playing && !!current, loading: loading || (status.isBuffering && !!current), error, play, toggle, stop };
}
