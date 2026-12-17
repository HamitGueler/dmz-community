/**
 * Zuschnitt der Audiospur eines Bittgebets (rein, ohne React Native). README, Abschnitt 14.
 * Quran.com liefert je Vers eine Aufnahme und Zeitmarken je Wort. Beginnt die Bitte mitten im Vers (z. B. „Rabbana atina“ ab Wort 4 von 2:201),
 * startet die Wiedergabe beim ersten Wort der Bitte und endet nach ihrem letzten Wort.
 */
export type WordTiming = { pos: number; start: number; end: number };
export type Clip = { start: number; end: number | null; exact: boolean };

/** Kleiner Vorlauf, damit der Anlaut nicht abgeschnitten wird (ms). */
export const LEAD_MS = 120;

/**
 * Start- und Endzeit für die Wörter `from` bis `to` (ab 1, einschließlich). `wordCount` ist die Zahl unserer Wörter im Vers.
 * Ohne passende Zeitmarken (andere Wortzahl, fehlende Daten) wird der ganze Vers gespielt (`exact: false`).
 */
export function clipFor(words: WordTiming[], wordCount: number, from = 1, to?: number): Clip {
  const last = to ?? wordCount;
  const partial = from > 1 || last < wordCount;
  if (!partial) return { start: 0, end: null, exact: true };
  const maxPos = words.reduce((m, w) => Math.max(m, w.pos), 0);
  const first = words.find((w) => w.pos === from);
  const lastW = [...words].reverse().find((w) => w.pos === last);
  if (maxPos !== wordCount || !first || !lastW) return { start: 0, end: null, exact: false };
  return { start: Math.max(0, first.start - LEAD_MS), end: last < wordCount ? lastW.end : null, exact: true };
}

/** Wortnummer (ab 1), die zur Zeit `ms` gesprochen wird; null zwischen den Wörtern oder ohne Zeitmarken. */
export function wordAt(words: WordTiming[], ms: number): number | null {
  for (const w of words) if (ms >= w.start && ms < w.end) return w.pos;
  return null;
}

/** Wort-Zeitmarken (Wortnummer ab 1, Beginn/Ende in ms). Rohdaten der Schnittstelle: [Index, Wortnummer, Beginn, Ende], bei manchen Rezitatoren als Zeichenketten. */
export function parseSegments(raw: unknown): WordTiming[] {
  if (!Array.isArray(raw)) return [];
  const out: WordTiming[] = [];
  for (const s of raw) {
    if (!Array.isArray(s) || s.length < 3) continue;
    const n = s.map(Number);
    const [pos, start, end] = n.length >= 4 ? n.slice(1, 4) : n;
    if ([pos, start, end].every(Number.isFinite) && end >= start) out.push({ pos, start, end });
  }
  return out;
}
