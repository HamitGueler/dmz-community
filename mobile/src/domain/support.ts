import type { SupporterInput, SupporterVia, SupportReportData } from './types';

/**
 * Freiwillige Unterstützung der App (README, Abschnitt 21): Die App bleibt kostenlos, nichts wird gesperrt.
 * Wer möchte, unterstützt sie mit einem monatlichen Beitrag ab 1,99 €. Hier liegen nur Regeln und Zustand, ohne UI
 * und ohne Zahlungsanbieter (der steckt austauschbar in `data/support.ts`).
 */

/** Mindestbetrag im Monat in Cent (Wunsch HG: „ab 1,99 € oder mehr“). */
export const SUPPORT_MIN_CENTS = 199;
/** Stufen des Schiebereglers (Wunsch HG 19.12.: Balken statt fester Beträge), kleinste zuerst. */
export const SUPPORT_STEPS = [199, 250, 300, 400, 500, 600, 700, 800, 900, 1000, 1200, 1500, 2000, 2500, 3000, 4000, 5000] as const;
/** Voreinstellung des Reglers: das Beispiel aus dem Text. */
export const SUPPORT_DEFAULT_CENTS = SUPPORT_MIN_CENTS;
/** Höchstbetrag als Schutz vor Tippfehlern; das Backend prüft dieselben Grenzen. */
export const SUPPORT_MAX_CENTS = 100_000;
/** Verwendungszweck für Dauerauftrag und Überweisung. */
export const SUPPORT_REFERENCE = 'Unterstützung DMZ-App';

/** Der dezente Hinweis auf Start erscheint frühestens nach so vielen Tagen Nutzung … */
export const HINT_AFTER_DAYS = 7;
/** … und nach „Ausblenden“ erst nach so vielen Tagen wieder. */
export const HINT_SNOOZE_DAYS = 90;

export type SupportVia = 'webform' | 'standingOrder' | 'demo' | 'store';

/**
 * Meldung an die Verwaltung (Statistik „Unterstützer“): ohne Namen (Standard), mit Namen (nur angemeldet und nur,
 * wenn die Person das wählt) oder gar nicht. Gemeldet werden nur Betrag, Weg und Beginn/Ende, nie Zahlungsdaten.
 */
export type SupportReport = 'anon' | 'named' | 'off';

/**
 * Was das Gerät über die eigene Unterstützung weiß. Die Zahlung läuft außerhalb der App; `active` heißt
 * „im Formular abgeschlossen oder selbst angegeben“.
 */
export type SupportState = {
  active: boolean;
  amountCents: number | null;
  /** Tag (YYYY-MM-DD), seit dem unterstützt wird. */
  since: string | null;
  via: SupportVia | null;
  /** Erster Tag, an dem die App diesen Zustand angelegt hat; Grundlage für die Wartezeit des Hinweises. */
  firstSeen: string | null;
  /** Hinweis bis zu diesem Tag (einschließlich) ausgeblendet. */
  hintHiddenUntil: string | null;
  report: SupportReport;
  /** Zufällige Kennung dieser einen Unterstützung beim Server (keine Geräte-ID; neu bei jedem Beginn). */
  pledgeId: string | null;
  /** Der Server kennt den aktuellen Stand (Betrag, Weg, Name ja/nein). */
  reported: boolean;
  /** Beendete Meldung, deren Ende der Server noch nicht hat (z. B. ohne Netz beendet). */
  pendingEnd: string | null;
};

export const DEFAULT_SUPPORT: SupportState = { active: false, amountCents: null, since: null, via: null, firstSeen: null, hintHiddenUntil: null, report: 'anon', pledgeId: null, reported: false, pendingEnd: null };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIAS: SupportVia[] = ['webform', 'standingOrder', 'demo', 'store'];
const REPORTS: SupportReport[] = ['anon', 'named', 'off'];
const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : null);
const uuid = (v: unknown) => (typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null);

/** Gespeicherten Stand prüfen; Unbekanntes fällt auf den Standard zurück. */
export function parseSupport(v: unknown): SupportState {
  if (!v || typeof v !== 'object') return DEFAULT_SUPPORT;
  const o = v as Record<string, unknown>;
  const amount = typeof o.amountCents === 'number' && Number.isInteger(o.amountCents) && supportAmountError(o.amountCents) === null ? o.amountCents : null;
  const via = VIAS.includes(o.via as SupportVia) ? (o.via as SupportVia) : null;
  const active = o.active === true && amount !== null;
  const report = REPORTS.includes(o.report as SupportReport) ? (o.report as SupportReport) : 'anon';
  const pledgeId = active ? uuid(o.pledgeId) : null;
  return {
    active, amountCents: active ? amount : null, since: active ? day(o.since) : null, via: active ? via : null,
    firstSeen: day(o.firstSeen), hintHiddenUntil: day(o.hintHiddenUntil), report,
    pledgeId, reported: pledgeId !== null && o.reported === true, pendingEnd: uuid(o.pendingEnd),
  };
}

/** Fehlertext für einen Betrag oder null, wenn er passt. */
export function supportAmountError(cents: number | null): string | null {
  if (cents === null || !Number.isFinite(cents)) return 'Bitte einen Betrag wie 1,99 oder 5 eingeben.';
  if (cents < SUPPORT_MIN_CENTS) return 'Der Mindestbetrag ist 1,99 € im Monat.';
  if (cents > SUPPORT_MAX_CENTS) return 'Bitte höchstens 1.000 € im Monat eingeben.';
  return null;
}

/** Index der Reglerstufe, die einem Betrag am nächsten liegt (für „Betrag ändern“ mit dem bisherigen Betrag). */
export function nearestStep(cents: number | null): number {
  if (cents === null) return 0;
  let best = 0;
  SUPPORT_STEPS.forEach((v, i) => { if (Math.abs(v - cents) < Math.abs(SUPPORT_STEPS[best] - cents)) best = i; });
  return best;
}

/** Reglerstufe aus einer Position 0–1 auf dem Balken. */
export function stepAt(fraction: number): number {
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  return Math.round(f * (SUPPORT_STEPS.length - 1));
}

/** Tag im Format YYYY-MM-DD (Berliner Tag kommt als Parameter, damit die Regel ohne Uhr testbar bleibt). */
export function addDays(dayKey: string, n: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Beim ersten Start den ersten Tag merken (sonst unverändert). */
export const withFirstSeen = (s: SupportState, today: string): SupportState => (s.firstSeen ? s : { ...s, firstSeen: today });

/**
 * Dezenter Hinweis auf Start: nie für Unterstützer, frühestens nach `HINT_AFTER_DAYS` Tagen Nutzung, und nach
 * dem Ausblenden erst wieder nach `HINT_SNOOZE_DAYS` Tagen. Es wird nichts gesperrt oder verzögert.
 */
export function showSupportHint(s: SupportState, today: string): boolean {
  if (s.active || !s.firstSeen) return false;
  if (today < addDays(s.firstSeen, HINT_AFTER_DAYS)) return false;
  return !s.hintHiddenUntil || today > s.hintHiddenUntil;
}

export const hideHint = (s: SupportState, today: string): SupportState => ({ ...s, hintHiddenUntil: addDays(today, HINT_SNOOZE_DAYS) });

/**
 * Unterstützung beginnen oder den Betrag ändern. `newId` ist eine frische Zufallskennung; eine laufende Meldung
 * behält ihre Kennung und ihren Beginn. Danach muss der Server den neuen Stand erfahren (`reported: false`).
 */
export function startSupport(s: SupportState, amountCents: number, via: SupportVia, today: string, newId: string): SupportState {
  const keep = s.active;
  return { ...s, active: true, amountCents, via, since: keep && s.since ? s.since : today,
    pledgeId: s.report === 'off' ? null : keep && s.pledgeId ? s.pledgeId : newId, reported: false };
}

/** „Ich unterstütze nicht mehr“: lokal beenden und, falls gemeldet, das Ende an den Server geben. */
export function endSupport(s: SupportState): SupportState {
  return { ...s, active: false, amountCents: null, via: null, since: null, pledgeId: null, reported: false,
    pendingEnd: s.reported && s.pledgeId ? s.pledgeId : s.pendingEnd };
}

/** Meldung umstellen. „Nicht melden“ zieht eine bestehende Meldung zurück; danach beginnt eine neue Kennung. */
export function setReport(s: SupportState, report: SupportReport, newId: string): SupportState {
  if (report === s.report) return s;
  if (report === 'off') return { ...s, report, pledgeId: null, reported: false, pendingEnd: s.reported && s.pledgeId ? s.pledgeId : s.pendingEnd };
  return { ...s, report, pledgeId: s.active ? s.pledgeId ?? newId : null, reported: false };
}

export type SupportSync =
  | { type: 'put'; id: string; amountCents: number; via: SupportVia; share: boolean }
  | { type: 'end'; id: string };

/** Was dem Server noch fehlt: zuerst ein ausstehendes Ende, dann der aktuelle Stand. */
export function supportSync(s: SupportState, signedIn: boolean): SupportSync | null {
  if (s.pendingEnd) return { type: 'end', id: s.pendingEnd };
  if (!s.active || s.report === 'off' || s.reported || !s.pledgeId || s.amountCents === null || !s.via) return null;
  return { type: 'put', id: s.pledgeId, amountCents: s.amountCents, via: s.via, share: s.report === 'named' && signedIn };
}

/** Nach erfolgreichem Senden vermerken; passt der Stand nicht mehr zur Sendung, bleibt er offen. */
export function markSynced(s: SupportState, done: SupportSync): SupportState {
  if (done.type === 'end') return s.pendingEnd === done.id ? { ...s, pendingEnd: null } : s;
  return s.pledgeId === done.id && s.amountCents === done.amountCents && s.via === done.via ? { ...s, reported: true } : s;
}

/** Zufällige Kennung (UUID v4) für eine Meldung; keine Geräte- oder Personenkennung. */
export function newPledgeId(random: () => number = Math.random): string {
  const h = Array.from({ length: 32 }, () => Math.floor(random() * 16).toString(16));
  h[12] = '4';
  h[16] = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  const x = h.join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

/**
 * Skript für das Spendenformular der Webseite im WebView: setzt Betrag und Rhythmus „Monatlich“ vor.
 * Die Seite liest `?amount=` nur für den Dank, nicht für das Formular; deshalb füllt die App die Felder selbst.
 * Feld-IDs aus dem Formular von dmzberlin.de/spende (Stand 18.12.2026): `custom_amount` (React-Feld, Schritt 0,50),
 * `payment_interval` (0 = einmalig, 1 = monatlich). Das Betragsfeld bekommt Schritt 0,01, damit 1,99 gültig ist.
 * Fehlen die Felder (Seite geändert), passiert nichts; die Person füllt dann selbst aus.
 */
export function donationPrefillScript(amountCents: number | null, monthly: boolean): string {
  const amount = amountCents && amountCents > 0 ? (amountCents / 100).toFixed(2) : '';
  return `(function(){var amount=${JSON.stringify(amount)},monthly=${monthly ? 'true' : 'false'},tries=0;
function set(el,v){var d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');if(d&&d.set){d.set.call(el,v);}else{el.value=v;}
el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
function run(){var a=document.getElementById('custom_amount'),i=document.getElementById('payment_interval');
if(!a||!i){if(tries++<40){setTimeout(run,250);}return;}
set(i,monthly?'1':'0');
if(amount){if(Math.round(Number(amount)*100)%50!==0){a.setAttribute('step','0.01');}set(a,amount);}
var f=document.getElementById('spendenformular');if(f&&f.scrollIntoView){f.scrollIntoView();}}
run();})();true;`;
}

/** Eine gespeicherte Unterstützung wie im Backend (`SupportPledge`); für den Demo-Modus und Tests. */
export type PledgeRow = { id: string; source: 'app' | 'admin'; amountCents: number; via: SupporterVia; startedOn: string; endedOn: string | null; userName: string | null; label: string | null };

/**
 * Statistik „Unterstützer“ wie `GET /api/admin/support`: aktive Unterstützungen, Summe und Durchschnitt pro Monat,
 * je Monat aktiv (Stand Monatsende bzw. heute), neu und beendet. Namen nur bei Zustimmung oder Eintrag der Verwaltung.
 */
export function buildSupportReport(rows: PledgeRow[], today: string, months: number): SupportReportData {
  const n = Math.min(24, Math.max(1, Math.round(months)));
  const [y, m] = today.split('-').map(Number);
  const monthKeys = Array.from({ length: n }, (_, k) => { const d = new Date(Date.UTC(y, m - 1 - (n - 1 - k), 1)); return d.toISOString().slice(0, 7); });
  const from = `${monthKeys[0]}-01`;
  const relevant = rows.filter((r) => r.endedOn === null || r.endedOn >= from);
  const isOn = (r: PledgeRow, at: string) => r.startedOn <= at && (r.endedOn === null || r.endedOn > at);
  const active = relevant.filter((r) => r.endedOn === null && r.startedOn <= today);
  const list = monthKeys.map((mk) => {
    const [yy, mm] = mk.split('-').map(Number);
    let end = new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
    if (end > today) end = today;
    const on = relevant.filter((r) => isOn(r, end));
    const inMonth = (d: string | null) => d !== null && d >= `${mk}-01` && d <= end;
    return { month: mk, active: on.length, started: relevant.filter((r) => inMonth(r.startedOn)).length, ended: relevant.filter((r) => inMonth(r.endedOn)).length, monthlyCents: on.reduce((a, r) => a + r.amountCents, 0) };
  });
  const supporters = relevant.filter((r) => r.source === 'admin' || r.userName)
    .map((r) => ({ id: r.source === 'admin' ? r.id : null, source: r.source, name: r.source === 'admin' ? r.label ?? '' : r.userName ?? '', amountCents: r.amountCents, via: r.via, startedOn: r.startedOn, endedOn: r.endedOn }))
    .sort((a, b) => Number(a.endedOn !== null) - Number(b.endedOn !== null) || b.startedOn.localeCompare(a.startedOn));
  const sum = active.reduce((a, r) => a + r.amountCents, 0);
  const byVia: Record<string, number> = {};
  for (const r of active) byVia[r.via] = (byVia[r.via] ?? 0) + 1;
  return { active: active.length, monthlyCents: sum, averageCents: active.length ? Math.floor(sum / active.length) : 0,
    fromApp: active.filter((r) => r.source === 'app').length, fromAdmin: active.filter((r) => r.source === 'admin').length,
    anonymous: active.filter((r) => r.source === 'app' && !r.userName).length, byVia, months: list, supporters };
}

/** Prüfung eines Eintrags der Verwaltung wie im Backend; liefert den ersten Fehlertext oder null. */
export function supporterInputError(i: SupporterInput, today: string): string | null {
  const amount = supportAmountError(i.amountCents);
  if (amount) return amount;
  if (!DAY.test(i.startedOn)) return 'Bitte den Beginn als Datum angeben.';
  if (i.startedOn > today) return 'Der Beginn darf nicht in der Zukunft liegen.';
  if (i.endedOn !== null && (!DAY.test(i.endedOn) || i.endedOn < i.startedOn || i.endedOn > today)) return 'Das Ende muss zwischen Beginn und heute liegen.';
  if (i.label.length > 80) return 'Höchstens 80 Zeichen.';
  return null;
}

export const SUPPORTER_VIA_LABEL: Record<SupporterVia, string> = { webform: 'Spendenformular', standingOrder: 'Dauerauftrag', other: 'Anderer Weg' };
