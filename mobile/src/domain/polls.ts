import { Poll, PollInput, Visibility } from './types';

/**
 * Umfragen (README, Abschnitt 18), ohne UI. Im verbundenen Modus entscheidet das Backend, was jemand sieht;
 * `pollView` bildet dieselben Regeln für den Demo-Modus nach (backend/…/Endpoints/PollEndpoints.cs).
 */
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 12;

/** Gespeicherte Umfrage (Demo-Modus): wie `Poll`, aber ohne die Felder, die vom Betrachter abhängen. */
export type StoredPoll = {
  id: string; question: string; description: string | null; visibility: Visibility; multipleChoice: boolean; showResults: boolean;
  closesAt: string | null; closedManually: boolean; publishedAt: string; version: number; options: { id: string; text: string }[]; draft?: boolean;
};
export type StoredVote = { pollId: string; optionId: string; userId: string };
export type PollViewer = { id: string | null; active: boolean; staff: boolean };

export const isPollClosed = (p: { closesAt: string | null; closedManually: boolean }, now: number) =>
  p.closedManually || (p.closesAt !== null && new Date(p.closesAt).getTime() <= now);

/** Sicht eines Betrachters: Ergebnis nur für die Verwaltung oder, wenn erlaubt, nach der eigenen Stimme bzw. nach dem Ende. */
export function pollView(poll: StoredPoll, votes: StoredVote[], viewer: PollViewer, now: number, admin = false): Poll {
  const own = votes.filter((v) => v.pollId === poll.id);
  const mine = viewer.id ? own.filter((v) => v.userId === viewer.id).map((v) => v.optionId) : [];
  const closed = isPollClosed(poll, now);
  const results = admin || viewer.staff || (poll.showResults && (mine.length > 0 || closed));
  return {
    id: poll.id, question: poll.question, description: poll.description, visibility: poll.visibility, multipleChoice: poll.multipleChoice,
    showResults: poll.showResults, closesAt: poll.closesAt, closed, publishedAt: poll.publishedAt, version: poll.version,
    options: poll.options.map((o) => ({ id: o.id, text: o.text, votes: results ? own.filter((v) => v.optionId === o.id).length : null })),
    voters: results ? new Set(own.map((v) => v.userId)).size : null,
    myVotes: mine,
    canVote: viewer.active && !closed && !poll.draft,
    draft: !!poll.draft,
  };
}

/** Eingabe prüfen wie das Backend; liefert eine deutsche Meldung oder null. */
export function pollInputError(i: Pick<PollInput, 'question' | 'description' | 'options'>): string | null {
  const q = i.question.trim();
  if (!q || q.length > 200) return 'Bitte eine Frage eingeben (höchstens 200 Zeichen).';
  if ((i.description?.trim().length ?? 0) > 1000) return 'Die Erklärung darf höchstens 1000 Zeichen haben.';
  const texts = i.options.map((o) => o.text.trim()).filter(Boolean);
  if (texts.length < MIN_OPTIONS || texts.length > MAX_OPTIONS) return 'Bitte 2 bis 12 Antworten eingeben.';
  if (texts.some((t) => t.length > 120)) return 'Eine Antwort darf höchstens 120 Zeichen haben.';
  if (new Set(texts.map((t) => t.toLowerCase())).size !== texts.length) return 'Jede Antwort darf nur einmal vorkommen.';
  return null;
}

/** Stimmen prüfen wie das Backend; liefert eine deutsche Meldung oder null. */
export function voteError(poll: { multipleChoice: boolean; options: { id: string }[] }, optionIds: string[]): string | null {
  if (optionIds.some((o) => !poll.options.some((x) => x.id === o))) return 'Diese Antwort gibt es nicht (mehr). Bitte neu laden.';
  if (!poll.multipleChoice && new Set(optionIds).size > 1) return 'Bei dieser Umfrage ist nur eine Antwort möglich.';
  return null;
}

/** Anteil einer Antwort an allen Teilnehmenden in Prozent (bei Mehrfachauswahl kann die Summe über 100 liegen). */
export function optionPercent(votes: number | null, voters: number | null): number {
  if (!votes || !voters) return 0;
  return Math.round((votes / voters) * 100);
}

/** IDs der Antworten mit den meisten Stimmen (bei Gleichstand mehrere, ohne Stimmen keine). */
export function leadingOptions(poll: Pick<Poll, 'options'>): string[] {
  const max = Math.max(0, ...poll.options.map((o) => o.votes ?? 0));
  return max === 0 ? [] : poll.options.filter((o) => o.votes === max).map((o) => o.id);
}
