import { tr } from '../i18n/lang';
import { Challenge, ChallengeInput, ChallengeState } from './types';

/**
 * Gemeinde-Challenges (README, Abschnitt 19), ohne UI. Im verbundenen Modus entscheidet das Backend;
 * `challengeView` bildet dieselben Regeln für den Demo-Modus nach (backend/…/Endpoints/ChallengeEndpoints.cs).
 */
export const MAX_ENTRY = 10_000;
export const MAX_GOAL = 10_000_000;
export const MAX_DAYS = 366;
const DAY = 24 * 60 * 60 * 1000;

/** Einheiten zur Auswahl; „Andere“ erlaubt eine eigene. Die Einheit wird in der App übersetzt, wenn es sie im Katalog gibt. */
export const UNIT_PRESETS = ['Seiten', 'Dhikr', 'Salawat', 'Verse', 'Suren', 'Juz', 'Rakat', 'Fastentage'] as const;
/** Einheiten, bei denen ein Tippzähler naheliegt. */
export const COUNTER_UNITS = new Set<string>(['Dhikr', 'Salawat']);

/** Gespeicherte Challenge (Demo-Modus), ohne die Felder, die vom Betrachter abhängen. */
export type StoredChallenge = Omit<Challenge, 'total' | 'participants' | 'state' | 'mine' | 'myLast' | 'canContribute'>;
export type StoredEntry = { id: string; challengeId: string; userId: string; amount: number; at: string };

export function challengeState(c: { startsAt: string; endsAt: string }, now: number): ChallengeState {
  if (now < Date.parse(c.startsAt)) return 'upcoming';
  return now < Date.parse(c.endsAt) ? 'running' : 'ended';
}

/** Sicht eines Betrachters: Gesamtstand für alle, eigene Summe und letzter Eintrag nur für das eigene Konto. */
export function challengeView(c: StoredChallenge, entries: StoredEntry[], viewer: { id: string | null; active: boolean }, now: number): Challenge {
  const own = entries.filter((e) => e.challengeId === c.id);
  const mine = viewer.id ? own.filter((e) => e.userId === viewer.id) : [];
  const last = [...mine].sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;
  const state = challengeState(c, now);
  return {
    ...c, state,
    total: own.reduce((n, e) => n + e.amount, 0),
    participants: new Set(own.map((e) => e.userId)).size,
    mine: mine.reduce((n, e) => n + e.amount, 0),
    myLast: last ? { id: last.id, amount: last.amount, at: last.at } : null,
    canContribute: viewer.active && !c.draft && state === 'running',
  };
}

/** Fortschritt in Prozent (0 bis 100, abgerundet; 100 erst, wenn das Ziel wirklich erreicht ist). */
export function challengePercent(total: number, goal: number): number {
  if (goal <= 0) return 0;
  if (total >= goal) return 100;
  return Math.max(0, Math.min(99, Math.floor((total / goal) * 100)));
}

/** Zahl mit Tausenderpunkten wie im Deutschen und Türkischen: 10.000. */
export function formatCount(n: number): string {
  const sign = n < 0 ? '-' : '';
  return sign + String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Ganze Zahl aus der Eingabe („1.000“, „1000“, „ 25 “); ungültig → null. */
export function parseCount(input: string): number | null {
  const s = input.replace(/\s/g, '');
  if (!/^\d{1,3}(\.\d{3})+$|^\d+$/.test(s)) return null;
  const n = Number(s.replace(/\./g, ''));
  return Number.isSafeInteger(n) ? n : null;
}

/** Eintrag prüfen wie das Backend. */
export function entryError(amount: number | null): string | null {
  if (amount === null || !Number.isInteger(amount) || amount < 1 || amount > MAX_ENTRY) return 'Bitte eine Zahl von 1 bis 10.000 eintragen.';
  return null;
}

/** Eingabe der Verwaltung prüfen wie das Backend; liefert eine deutsche Meldung oder null. */
export function challengeInputError(i: Pick<ChallengeInput, 'title' | 'description' | 'unit' | 'goal' | 'startsAt' | 'endsAt'>, now: number): string | null {
  const title = i.title.trim();
  if (!title || title.length > 120) return 'Bitte einen Titel eingeben (höchstens 120 Zeichen).';
  if ((i.description?.trim().length ?? 0) > 1000) return 'Die Beschreibung darf höchstens 1000 Zeichen haben.';
  const unit = i.unit.trim();
  if (!unit || unit.length > 30) return 'Bitte eine Einheit eingeben, z. B. Seiten (höchstens 30 Zeichen).';
  if (!Number.isInteger(i.goal) || i.goal < 1 || i.goal > MAX_GOAL) return 'Bitte ein Ziel von 1 bis 10.000.000 eingeben.';
  const start = i.startsAt ? Date.parse(i.startsAt) : now;
  const end = Date.parse(i.endsAt);
  if (!(end > start)) return 'Das Ende muss nach dem Beginn liegen.';
  if (end - start > MAX_DAYS * DAY) return 'Eine Challenge darf höchstens ein Jahr dauern.';
  return null;
}

/** Einheit anzeigen: Voreinstellungen übersetzt, eigene Einheiten so, wie die Verwaltung sie geschrieben hat. */
export function unitLabel(unit: string): string {
  // Eigener Katalogschlüssel, weil z. B. „Suren“ als Überschrift anders übersetzt wird als nach einer Zahl („10 sure“).
  const key = `${unit} (Einheit)`;
  const t = tr(key);
  return t === key ? unit : t;
}

/** „6.240 von 10.000 Seiten“ als ganzer Satz (README Abschnitt 3: nie aus Bruchstücken). */
export const progressText = (c: Pick<Challenge, 'total' | 'goal' | 'unit'>) => tr('{0} von {1} {2}', formatCount(c.total), formatCount(c.goal), unitLabel(c.unit));

/** Zustand in Worten: „noch 12 Tage“, „beginnt am 20.12.2026“, „beendet“. */
export function challengeWhenText(c: Pick<Challenge, 'state' | 'startsAt' | 'endsAt'>, now: number, fmtDate: (iso: string) => string): string {
  if (c.state === 'upcoming') return tr('beginnt am {0}', fmtDate(c.startsAt));
  if (c.state === 'ended') return tr('beendet am {0}', fmtDate(c.endsAt));
  const days = Math.ceil((Date.parse(c.endsAt) - now) / DAY);
  if (days > 1) return tr('noch {0} Tage', days);
  const hours = Math.max(1, Math.ceil((Date.parse(c.endsAt) - now) / 3_600_000));
  return hours >= 24 ? tr('noch 1 Tag') : tr('noch {0} Std', hours);
}

export const participantsText = (n: number) => (n === 1 ? tr('1 Person macht mit') : tr('{0} machen mit', formatCount(n)));

/** Schnellwahl für den Eintrag, passend zur Größe des Ziels. */
export function quickAmounts(goal: number): number[] {
  if (goal >= 5000) return [10, 33, 100, 500];
  if (goal >= 500) return [1, 5, 10, 20];
  return [1, 2, 5, 10];
}

/** Dauer-Schnellwahl im Formular: 1, 2, 3 Wochen, 30 Tage. */
export const DURATION_PRESETS = [7, 14, 21, 30] as const;

/** Vorlagen im Formular; alles bleibt änderbar. */
export function challengeTemplates(): { label: string; value: string; title: string; unit: string; goal: number; days: number; counter: boolean }[] {
  return [
    { label: tr('1.000 Seiten Koran'), value: 'koran', title: tr('Gemeinsam 1.000 Seiten Koran'), unit: 'Seiten', goal: 1000, days: 21, counter: false },
    { label: tr('10.000 Dhikr'), value: 'dhikr', title: tr('Gemeinsam 10.000 Dhikr'), unit: 'Dhikr', goal: 10000, days: 21, counter: true },
    { label: tr('Salawat'), value: 'salawat', title: tr('Gemeinsam 5.000 Salawat'), unit: 'Salawat', goal: 5000, days: 14, counter: true },
  ];
}

/** Beim Wechsel zu einem höheren Ziel darf es eine neue Feier geben; sonst einmal je Challenge und Gerät. */
export const celebrationKey = (c: Pick<Challenge, 'id' | 'goal'>) => `${c.id}:${c.goal}`;

/** Sortierschlüssel für Start: laufende Challenges stehen oben, alles andere nach Veröffentlichung. */
export const challengeFeedAt = (c: Pick<Challenge, 'state' | 'publishedAt'>, nowIso: string) => (c.state === 'running' ? nowIso : c.publishedAt);

/** Ziel einer Push-Nachricht (`data` mit `postId` und `kind: "challenge"`, siehe backend/…/Services/Push.cs); sonst null. */
export function challengePushId(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  return d.kind === 'challenge' && typeof d.postId === 'string' && d.postId.length > 0 && d.postId.length <= 64 ? d.postId : null;
}
