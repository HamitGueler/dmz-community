import { tr } from '../i18n/lang';
import type { UsageMonth, UsageReport } from './types';

/**
 * Nutzungsstatistik (README, Abschnitt 20): anonyme Zähler, damit die Verwaltung sieht, was die App bringt.
 * Gezählt wird nur „Ereignis X so oft“, bei Beiträgen und Aktionen zusätzlich deren ID. Keine Namen, keine Geräte-ID,
 * keine Einzelprofile. Die Liste muss zu Services/Usage.cs im Backend passen (unbekannte Namen lehnt der Server ab).
 */
export type UsageEvent =
  | 'appOpen' | 'pushOpen' | 'widgetOpen'
  | 'postView' | 'campaignView' | 'linkOpen' | 'videoOpen'
  | 'donateView' | 'donateOpen' | 'donateDone' | 'ibanCopy'
  | 'supportView' | 'supportOpen' | 'supportDone'
  | 'quranOpen' | 'quranPage' | 'duaView'
  | 'prayerView' | 'calendarView' | 'readView'
  | 'pollVote' | 'challengeEntry' | 'reaction';

export type UsageGroup = 'App' | 'Inhalte' | 'Spenden' | 'Koran und Gebet' | 'Mitmachen';

/** Reihenfolge, Gruppe und Bezeichnung in der Verwaltung. */
export const USAGE_EVENTS: { id: UsageEvent; group: UsageGroup; label: string }[] = [
  { id: 'appOpen', group: 'App', label: 'App geöffnet' },
  { id: 'pushOpen', group: 'App', label: 'Über eine Mitteilung geöffnet' },
  { id: 'widgetOpen', group: 'App', label: 'Über ein Widget geöffnet' },
  { id: 'postView', group: 'Inhalte', label: 'Beiträge angesehen' },
  { id: 'campaignView', group: 'Inhalte', label: 'Spendenaktionen angesehen' },
  { id: 'linkOpen', group: 'Inhalte', label: 'Links geöffnet' },
  { id: 'videoOpen', group: 'Inhalte', label: 'Videos geöffnet' },
  { id: 'donateView', group: 'Spenden', label: 'Reiter Spenden geöffnet' },
  { id: 'donateOpen', group: 'Spenden', label: 'Spendenformular oder PayPal geöffnet' },
  { id: 'donateDone', group: 'Spenden', label: 'Spende im Formular abgeschlossen' },
  { id: 'ibanCopy', group: 'Spenden', label: 'Bankdaten kopiert' },
  { id: 'supportView', group: 'Spenden', label: 'Seite „App unterstützen“ geöffnet' },
  { id: 'supportOpen', group: 'Spenden', label: 'App-Unterstützung begonnen' },
  { id: 'supportDone', group: 'Spenden', label: 'App-Unterstützung abgeschlossen' },
  { id: 'quranOpen', group: 'Koran und Gebet', label: 'Koran geöffnet' },
  { id: 'quranPage', group: 'Koran und Gebet', label: 'Koranseiten gelesen' },
  { id: 'duaView', group: 'Koran und Gebet', label: 'Bittgebete angesehen' },
  { id: 'readView', group: 'Koran und Gebet', label: 'Reiter Lesen geöffnet' },
  { id: 'prayerView', group: 'Koran und Gebet', label: 'Gebetszeiten angesehen' },
  { id: 'calendarView', group: 'Mitmachen', label: 'Kalender angesehen' },
  { id: 'pollVote', group: 'Mitmachen', label: 'Bei Umfragen abgestimmt' },
  { id: 'challengeEntry', group: 'Mitmachen', label: 'Bei Challenges eingetragen' },
  { id: 'reaction', group: 'Mitmachen', label: 'Mabruk und Gefällt mir' },
];

export const USAGE_GROUPS: UsageGroup[] = ['App', 'Inhalte', 'Spenden', 'Koran und Gebet', 'Mitmachen'];

/** Ereignisse, die einen Beitrag oder eine Spendenaktion betreffen dürfen. */
const WITH_REF: ReadonlySet<UsageEvent> = new Set(['postView', 'campaignView', 'linkOpen', 'videoOpen']);

/** Welche Unterseite welches Ereignis zählt; Editor, Verwaltung und Einstellungen zählen nicht. */
export function usageForRoute(r: { name: string; id?: string; monthly?: boolean }): { event: UsageEvent; ref?: string } | null {
  switch (r.name) {
    case 'postDetail': return { event: 'postView', ref: r.id };
    case 'campaignDetail': return { event: 'campaignView', ref: r.id };
    case 'surah': return { event: 'quranOpen' };
    case 'dua': return { event: 'duaView' };
    case 'donateForm': return { event: r.monthly ? 'supportOpen' : 'donateOpen' };
    case 'support': return { event: 'supportView' };
    default: return null;
  }
}

/** Reiter, die gezählt werden. Start zählt nicht extra (jede Öffnung landet dort), Profil auch nicht. */
export function usageForTab(t: string): UsageEvent | null {
  return t === 'prayer' ? 'prayerView' : t === 'read' ? 'readView' : t === 'calendar' ? 'calendarView' : t === 'donate' ? 'donateView' : null;
}

/** Eine neue App-Öffnung zählt nach dem Start und wenn die App länger als 30 Minuten im Hintergrund war. */
export const REOPEN_AFTER_MS = 30 * 60_000;
export const countsAsOpen = (backgroundSince: number | null, now: number) => backgroundSince === null || now - backgroundSince >= REOPEN_AFTER_MS;

export type UsageItem = { name: UsageEvent; ref?: string; count: number };

/** Grenzen wie im Backend: höchstens 40 verschiedene Einträge je Sendung, höchstens 200 je Eintrag. */
export const MAX_ITEMS = 40;
export const MAX_COUNT = 200;
/** Spätestens ab so vielen Ereignissen wird gesendet, sonst etwa einmal pro Minute und beim Wechsel in den Hintergrund. */
export const FLUSH_AT = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Sammelt Ereignisse im Speicher und fasst gleiche zusammen. Nichts davon wird auf dem Gerät gespeichert.
 * Scheitert das Senden, kommen die Einträge zurück in den Puffer (gedeckelt, damit offline nichts endlos wächst).
 */
export class UsageBuffer {
  private counts = new Map<string, number>();
  private total = 0;

  add(event: UsageEvent, ref?: string) {
    // Nur echte IDs (Demo-IDs wie „p1“ gibt es auf dem Server nicht) und nur bei Ereignissen mit Bezug.
    const r = ref && WITH_REF.has(event) && UUID.test(ref) ? ref.toLowerCase() : '';
    const key = `${event}|${r}`;
    if (!this.counts.has(key) && this.counts.size >= MAX_ITEMS) return;
    this.counts.set(key, Math.min(MAX_COUNT, (this.counts.get(key) ?? 0) + 1));
    this.total++;
  }

  get size() { return this.total; }

  /** Leert den Puffer und gibt die Einträge zum Senden zurück. */
  take(): UsageItem[] {
    const items = [...this.counts].map(([key, count]) => {
      const [name, ref] = key.split('|');
      return ref ? { name: name as UsageEvent, ref, count } : { name: name as UsageEvent, count };
    });
    this.counts.clear();
    this.total = 0;
    return items;
  }

  /** Nicht gesendete Einträge zurücklegen. */
  restore(items: UsageItem[]) {
    for (const it of items) {
      const key = `${it.name}|${it.ref ?? ''}`;
      if (!this.counts.has(key) && this.counts.size >= MAX_ITEMS) continue;
      const before = this.counts.get(key) ?? 0;
      const after = Math.min(MAX_COUNT, before + it.count);
      this.counts.set(key, after);
      this.total += after - before;
    }
  }
}

// --- Auswertung für die Verwaltung ---

export const usageLabel = (e: string) => USAGE_EVENTS.find((x) => x.id === e)?.label ?? e;

/** Summe eines Ereignisses über alle Monate des Berichts. */
export const totalOf = (r: UsageReport, e: UsageEvent) => r.months.reduce((s, m) => s + (m.counts[e] ?? 0), 0);

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
/** Kurzer Monatsname in der App-Sprache („Dez“, „Ara“, „ديسمبر“) aus „2026-12“; unbekannt bleibt der Schlüssel. */
export function monthShort(key: string): string {
  const m = Number(key.split('-')[1]);
  return MONTHS[m - 1] ? tr(MONTHS[m - 1]) : key;
}
/** Monat mit Jahr „Dez 2026“ aus „2026-12“. */
export function monthLabel(key: string): string {
  const y = key.split('-')[0];
  const s = monthShort(key);
  return s === key ? key : `${s} ${y}`;
}

export type MonthPoint = { month: string; label: string; short: string; value: number };

/** Werte eines Ereignisses je Monat, ältester zuerst (Zeitachse des Säulendiagramms). */
export function monthSeries(months: UsageMonth[], e: UsageEvent): MonthPoint[] {
  return months.map((m) => ({ month: m.month, label: monthLabel(m.month), short: monthShort(m.month), value: m.counts[e] ?? 0 }));
}

/** Durchschnitt je Monat ohne den laufenden (letzten) Monat; mit nur einem Monat dieser selbst. */
export function monthAverage(points: MonthPoint[]): number {
  const done = points.length > 1 ? points.slice(0, -1) : points;
  return done.length ? done.reduce((s, p) => s + p.value, 0) / done.length : 0;
}

/**
 * Entwicklung des letzten abgeschlossenen Monats gegenüber dem davor, in Prozent (gerundet).
 * Der laufende Monat zählt nicht, weil er noch nicht vorbei ist. null, wenn es keinen Vergleich gibt.
 */
export function monthTrend(months: UsageMonth[], e: UsageEvent): { month: string; pct: number } | null {
  if (months.length < 3) return null;
  const last = months[months.length - 2];
  const prev = months[months.length - 3].counts[e] ?? 0;
  if (prev === 0) return null;
  return { month: last.month, pct: Math.round((((last.counts[e] ?? 0) - prev) / prev) * 100) };
}

/** Bereiche, deren Aktionen im Anteilsdiagramm zusammengezählt werden. „App“ (Öffnungen) ist keine Aktion. */
export const SHARE_GROUPS: UsageGroup[] = ['Inhalte', 'Spenden', 'Koran und Gebet', 'Mitmachen'];
/** Einzelne Koranseiten würden den Bereich übergewichten (jede Seite zählt); dort zählt „Koran geöffnet“. */
const NOT_IN_SHARES: ReadonlySet<UsageEvent> = new Set(['quranPage']);

/** Anteile der Aktionen nach Bereich, feste Reihenfolge (Farbe folgt dem Bereich, nicht dem Rang). Summe der Anteile 1. */
export function areaShares(r: UsageReport): { group: UsageGroup; value: number; share: number }[] {
  const rows = SHARE_GROUPS.map((group) => ({
    group,
    value: USAGE_EVENTS.filter((e) => e.group === group && !NOT_IN_SHARES.has(e.id)).reduce((s, e) => s + totalOf(r, e.id), 0),
  }));
  const sum = rows.reduce((s, x) => s + x.value, 0);
  return rows.map((x) => ({ ...x, share: sum > 0 ? x.value / sum : 0 }));
}

/** Ganzzahliger Prozentwert, der für kleine Anteile nicht auf 0 fällt („< 1 %“ statt „0 %“). */
export function percentText(share: number): string {
  if (share <= 0) return '0 %';
  if (share < 0.005) return '< 1 %';
  return `${Math.round(share * 100)} %`;
}

/** Ereignisse einer Gruppe mit Summe im Zeitraum und Verlauf je Monat (`series`, ältester zuerst); `share` relativ zum stärksten der Gruppe. Gruppen ohne Zählung entfallen. */
export function groupTotals(r: UsageReport): { group: UsageGroup; rows: { id: UsageEvent; label: string; value: number; share: number; series: number[] }[] }[] {
  return USAGE_GROUPS.map((group) => {
    const rows = USAGE_EVENTS.filter((e) => e.group === group).map((e) => ({
      id: e.id, label: e.label, value: totalOf(r, e.id), series: r.months.map((m) => m.counts[e.id] ?? 0),
    }));
    const max = Math.max(0, ...rows.map((x) => x.value));
    return { group, rows: rows.map((x) => ({ ...x, share: max > 0 ? x.value / max : 0 })) };
  }).filter((g) => g.rows.some((x) => x.value > 0));
}

export const isEmptyReport = (r: UsageReport) => r.months.every((m) => Object.keys(m.counts).length === 0);
