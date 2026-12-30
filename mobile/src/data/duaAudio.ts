import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { clipFor, WordTiming, wordAt } from '../domain/duaClip';
import type { DuaSegment } from '../domain/duas';
import { parseRef, SURAHS } from '../domain/quran';
import { verseAudio } from './quranApi';

export type DuaAudio = {
  /** Index des laufenden Abschnitts (Vers oder Versteil) und dessen Versschlüssel. */
  index: number | null; current: string | null;
  /** Wort (ab 1, Nummer im Vers), das gerade gesprochen wird, sofern Zeitmarken vorliegen. */
  word: number | null;
  /** false: Für mindestens einen Versteil fehlten passende Zeitmarken, dort läuft der ganze Vers. */
  exact: boolean;
  playing: boolean; loading: boolean; error: string | null;
  play: () => void; toggle: () => void; stop: () => void;
};

type Item = { key: string; url: string; start: number; end: number | null; words: WordTiming[] };

/**
 * Spielt ein Bittgebet Abschnitt für Abschnitt mit dem gewählten Rezitator (README, Abschnitt 14).
 * Beginnt die Bitte mitten im Vers, springt die Wiedergabe an das erste Wort der Bitte und hört nach ihrem letzten Wort auf
 * (Wort-Zeitmarken von Quran.com). Meldet Abschnitt und Wort für die mitlaufende Markierung. Stoppt beim Verlassen.
 */
export function useDuaAudio(segments: DuaSegment[], reciterId: string): DuaAudio {
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const [index, setIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exact, setExact] = useState(true);
  const queue = useRef<Item[]>([]);
  const finishedFor = useRef<number | null>(null);
  const seekedFor = useRef<number | null>(null);
  /** Nach einem Wechsel kurz warten, bis Zeit und Status zur neuen Aufnahme gehören. */
  const armedAt = useRef(0);
  const run = useRef(0);
  const segKey = segments.map((s) => `${s.ref}/${s.from ?? ''}/${s.to ?? ''}`).join(',');
  const segRef = useRef(segments);
  segRef.current = segments;

  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true }).catch((e) => console.warn('Audiomodus nicht gesetzt', e)); }, []);

  const playAt = useCallback((i: number) => {
    const item = queue.current[i];
    if (!item) return;
    const id = run.current;
    finishedFor.current = null;
    seekedFor.current = null;
    armedAt.current = Date.now() + 400;
    setIndex(i);
    player.replace({ uri: item.url });
    if (item.start <= 0) { player.play(); return; }
    // Erst an den Anfang der Bitte springen, dann abspielen (kein hörbarer Vorspann).
    player.seekTo(item.start / 1000)
      .catch((e) => console.warn('Springen in der Aufnahme fehlgeschlagen', e))
      .finally(() => { if (id === run.current) { seekedFor.current = i; player.play(); } });
  }, [player]);

  const stop = useCallback(() => {
    run.current++;
    try { player.pause(); } catch (e) { console.warn('Wiedergabe nicht angehalten', e); }
    setIndex(null); setLoading(false); queue.current = [];
  }, [player]);

  const play = useCallback(() => {
    const id = ++run.current;
    const segs = segRef.current;
    setLoading(true); setError(null);
    Promise.all(segs.map((s) => verseAudio(s.ref, reciterId)))
      .then((files) => {
        if (id !== run.current) return;
        let allExact = true;
        queue.current = segs.map((s, i) => {
          const r = parseRef(s.ref);
          const count = r ? SURAHS[r.surah - 1].v[r.ayah - 1].split(' ').filter(Boolean).length : 0;
          const c = clipFor(files[i].words, count, s.from, s.to);
          if (!c.exact) allExact = false;
          return { key: s.ref, url: files[i].url, start: c.start, end: c.end, words: c.exact ? files[i].words : [] };
        });
        setExact(allExact);
        playAt(0);
      })
      .catch((e) => { if (id === run.current) setError(e instanceof Error ? e.message : 'Die Aufnahme konnte nicht geladen werden.'); })
      .finally(() => { if (id === run.current) setLoading(false); });
  }, [reciterId, playAt]);

  const next = useCallback(() => {
    const i = index ?? -1;
    if (finishedFor.current === i) return;
    finishedFor.current = i;
    if (i + 1 < queue.current.length) playAt(i + 1);
    else { try { player.pause(); } catch { /* schon angehalten */ } setIndex(null); }
  }, [index, player, playAt]);

  // Ende eines Abschnitts: Aufnahme zu Ende oder Ende der Bitte mitten im Vers erreicht.
  const ms = status.currentTime * 1000;
  const item = index !== null ? queue.current[index] : undefined;
  useEffect(() => {
    if (!item || index === null || Date.now() < armedAt.current) return;
    if (status.didJustFinish) { next(); return; }
    if (item.end === null || !status.playing) return;
    if (ms >= item.end) { next(); return; }
    // Kurz vor dem Ende genau planen, statt auf die nächste Statusmeldung (alle 100 ms) zu warten: sonst klingt das Folgewort an.
    const left = item.end - ms;
    if (left > 300) return;
    const t = setTimeout(next, left);
    return () => clearTimeout(t);
  }, [status.didJustFinish, status.playing, ms, item, index, next]);

  // Anderes Gebet oder anderer Rezitator: laufende Wiedergabe beenden. Späte Antworten werden über `run` verworfen.
  useEffect(() => { stop(); }, [segKey, reciterId, stop]);
  useEffect(() => () => { run.current++; }, []);

  const toggle = useCallback(() => { if (status.playing) player.pause(); else if (index !== null) player.play(); else play(); }, [status.playing, index, player, play]);

  const word = item && item.words.length && (item.start <= 0 || seekedFor.current === index) ? wordAt(item.words, ms) : null;
  return {
    index, current: item?.key ?? null, word, exact,
    playing: status.playing && index !== null, loading: loading || (status.isBuffering && index !== null), error, play, toggle, stop,
  };
}
