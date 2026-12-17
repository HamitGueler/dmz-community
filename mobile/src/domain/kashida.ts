import type { QuranFont } from './quranSettings';

/**
 * Blocksatz wie im gedruckten Mushaf (README, Abschnitt 14): Volle Zeilen werden nicht nur über größere Wortabstände gefüllt,
 * sondern vor allem durch gedehnte Verbindungen zwischen Buchstaben (Kaschida, Zeichen U+0640). Die Buchstaben bleiben dieselben;
 * die Dehnung steht immer zwischen zwei verbundenen Buchstaben, nie nach einem nicht verbindenden (ا د ذ ر ز و …) und nie in Lam-Alif.
 */
export const TATWEEL = 'ـ';

/** Breite von Kaschida und Leerzeichen in em je Schrift (mit fontkit aus den gebündelten Schriften gemessen). */
export const TATWEEL_EM: Record<QuranFont, number> = { amiriQuran: 0.185, amiri: 0.185, scheherazade: 0.088, naskh: 0.21 };
export const SPACE_EM: Record<QuranFont, number> = { amiriQuran: 0.292, amiri: 0.292, scheherazade: 0.269, naskh: 0.221 };

/** Wortabstand, den der Blocksatz zusätzlich zum Leerzeichen höchstens gibt, in em; den Rest füllt die Dehnung. */
export const EXTRA_GAP_EM = 0.13;
/** Höchstens so viele Dehnungszeichen je Wort, sonst wirkt das Wort gezogen. */
export const MAX_PER_WORD = 3;

const MARK = /[ؐ-ًؚ-ٰٟۖ-ࣰۭ-ࣲ]/;
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ࣰۭ-ࣲ]/g;
const LETTER = /[ء-يٱ]/;
/** Buchstaben, die nach links (zum nächsten Buchstaben) verbinden. */
const JOINS_NEXT = new Set([...'بتثجحخسشصضطظعغفقكلمنهيئى']);
const ALEF = new Set([...'اأإآٱ']);

/** Stelle (Index im Wort), an der eine Dehnung eingefügt werden kann: die letzte Verbindung im Wort; -1, wenn es keine gibt. */
export function stretchPoint(word: string): number {
  let best = -1;
  for (let i = 0; i < word.length; i++) {
    const c = word[i];
    if (MARK.test(c) || !JOINS_NEXT.has(c)) continue;
    let j = i + 1;
    while (j < word.length && MARK.test(word[j])) j++;
    if (j < word.length && LETTER.test(word[j]) && !(c === 'ل' && ALEF.has(word[j]))) best = j;
  }
  return best;
}

/** Wort mit k Dehnungszeichen an seiner Dehnungsstelle. */
export function stretchWord(word: string, k: number): string {
  const p = k > 0 ? stretchPoint(word) : -1;
  return p < 0 ? word : word.slice(0, p) + TATWEEL.repeat(k) + word.slice(p);
}

const letters = (w: string) => w.replace(MARKS, '').length;

/**
 * Verteilt so viele Dehnungen auf die Wörter einer Zeile, wie in `extraEm` passen. Längere Wörter zuerst (wie im Druck),
 * kurze Wörter (unter vier Buchstaben) und nicht dehnbare Wörter (z. B. Lafzatullah) bleiben, wie sie sind.
 */
export function kashidaCounts(words: { text: string; stretchable: boolean }[], extraEm: number, tatweelEm: number): number[] {
  const counts = words.map(() => 0);
  let need = Math.floor(extraEm / tatweelEm);
  const cand = words.map((w, i) => (w.stretchable && letters(w.text) >= 4 && stretchPoint(w.text) >= 0 ? i : -1)).filter((i) => i >= 0)
    .sort((a, b) => letters(words[b].text) - letters(words[a].text) || a - b);
  for (let round = 0; need > 0 && round < MAX_PER_WORD; round++) {
    for (const i of cand) { if (need <= 0) break; counts[i]++; need--; }
  }
  return counts;
}
