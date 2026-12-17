import { leadingOptions, optionPercent, pollInputError, pollView, StoredPoll, StoredVote, voteError } from '../domain/polls';

const poll: StoredPoll = {
  id: 'p', question: 'Wann?', description: null, visibility: 'members', multipleChoice: true, showResults: true, closesAt: null, closedManually: false,
  publishedAt: '2026-12-17T10:00:00Z', version: 1, options: [{ id: 'a', text: 'Fr' }, { id: 'b', text: 'Sa' }, { id: 'c', text: 'So' }],
};
const votes: StoredVote[] = [
  { pollId: 'p', optionId: 'a', userId: 'u1' }, { pollId: 'p', optionId: 'b', userId: 'u1' },
  { pollId: 'p', optionId: 'a', userId: 'u2' }, { pollId: 'x', optionId: 'z', userId: 'u3' },
];
const now = Date.parse('2026-12-17T12:00:00Z');
const member = (id: string) => ({ id, active: true, staff: false });

describe('Umfragen: wer sieht was (wie das Backend)', () => {
  it('ohne eigene Stimme kein Ergebnis, danach schon; Teilnehmende zählen einmal', () => {
    const before = pollView(poll, votes, member('u9'), now);
    expect(before.voters).toBeNull();
    expect(before.options.every((o) => o.votes === null)).toBe(true);
    expect(before.canVote).toBe(true);
    const after = pollView(poll, votes, member('u1'), now);
    expect(after.myVotes).toEqual(['a', 'b']);
    expect(after.voters).toBe(2);
    expect(after.options.map((o) => o.votes)).toEqual([2, 1, 0]);
  });

  it('Gäste dürfen nicht abstimmen, die Verwaltung sieht immer das Ergebnis', () => {
    const guest = pollView(poll, votes, { id: null, active: false, staff: false }, now);
    expect(guest.canVote).toBe(false);
    expect(guest.voters).toBeNull();
    expect(pollView(poll, votes, { id: 'adm', active: true, staff: true }, now).voters).toBe(2);
  });

  it('ohne Freigabe des Ergebnisses sehen es Teilnehmende auch nach dem Ende nicht', () => {
    const hidden = { ...poll, showResults: false, closedManually: true };
    expect(pollView(hidden, votes, member('u1'), now).voters).toBeNull();
    expect(pollView(hidden, votes, member('u1'), now, true).voters).toBe(2);
  });

  it('beendet von Hand oder durch das Ende: keine Stimme mehr, Ergebnis für alle (wenn erlaubt)', () => {
    const past = pollView({ ...poll, closesAt: '2026-12-17T11:59:00Z' }, votes, member('u9'), now);
    expect(past.closed).toBe(true);
    expect(past.canVote).toBe(false);
    expect(past.voters).toBe(2);
    expect(pollView({ ...poll, closedManually: true }, votes, member('u9'), now).closed).toBe(true);
  });
});

describe('Umfragen: Prüfungen', () => {
  const input = (options: string[], question = 'Frage') => ({ question, description: null, options: options.map((text) => ({ id: null, text })) });
  it('Frage und 2 bis 12 verschiedene Antworten', () => {
    expect(pollInputError(input(['A', 'B']))).toBeNull();
    expect(pollInputError(input(['A', 'B'], '  '))).toMatch(/Frage/);
    expect(pollInputError(input(['A', ' ']))).toMatch(/2 bis 12/);
    expect(pollInputError(input(Array.from({ length: 13 }, (_, i) => `A${i}`)))).toMatch(/2 bis 12/);
    expect(pollInputError(input(['Ja', 'ja']))).toMatch(/nur einmal/);
    expect(pollInputError(input(['A', 'x'.repeat(121)]))).toMatch(/120/);
  });
  it('Stimmen: nur bekannte Antworten, bei Einfachauswahl genau eine', () => {
    expect(voteError(poll, ['a', 'b'])).toBeNull();
    expect(voteError({ ...poll, multipleChoice: false }, ['a', 'b'])).toMatch(/nur eine/);
    expect(voteError(poll, ['zz'])).toMatch(/gibt es nicht/);
  });
  it('Prozent je Teilnehmende und führende Antworten', () => {
    expect(optionPercent(2, 3)).toBe(67);
    expect(optionPercent(null, 3)).toBe(0);
    expect(optionPercent(1, 0)).toBe(0);
    expect(leadingOptions({ options: [{ id: 'a', text: '', votes: 2 }, { id: 'b', text: '', votes: 2 }, { id: 'c', text: '', votes: 1 }] })).toEqual(['a', 'b']);
    expect(leadingOptions({ options: [{ id: 'a', text: '', votes: 0 }, { id: 'b', text: '', votes: null }] })).toEqual([]);
  });
});
