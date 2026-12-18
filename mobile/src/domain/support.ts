/**
 * Freiwillige Unterstützung der App (README, Abschnitt 21): Die App bleibt kostenlos, nichts wird gesperrt.
 * Wer möchte, unterstützt sie mit einem monatlichen Beitrag ab 1,99 €. Hier liegen nur Regeln und Zustand, ohne UI
 * und ohne Zahlungsanbieter (der steckt austauschbar in `data/support.ts`).
 */

/** Mindestbetrag im Monat in Cent (Wunsch HG: „ab 1,99 € oder mehr“). */
export const SUPPORT_MIN_CENTS = 199;
/** Vorschläge im Formular; frei wählbar ist jeder Betrag ab dem Minimum. */
export const SUPPORT_TIERS = [199, 499, 999] as const;
/** Höchstbetrag als Schutz vor Tippfehlern (z. B. 1999 statt 19,99). */
export const SUPPORT_MAX_CENTS = 100_000;
/** Verwendungszweck für Dauerauftrag und Überweisung. */
export const SUPPORT_REFERENCE = 'Unterstützung DMZ-App';

/** Der dezente Hinweis auf Start erscheint frühestens nach so vielen Tagen Nutzung … */
export const HINT_AFTER_DAYS = 7;
/** … und nach „Ausblenden“ erst nach so vielen Tagen wieder. */
export const HINT_SNOOZE_DAYS = 90;

export type SupportVia = 'webform' | 'standingOrder' | 'demo' | 'store';

/**
 * Was das Gerät über die eigene Unterstützung weiß. Nur lokal gespeichert: Die App kennt keine Zahlungsdaten und
 * schickt nichts davon an den Server. `active` heißt „hat hier angegeben bzw. im Formular abgeschlossen“.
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
};

export const DEFAULT_SUPPORT: SupportState = { active: false, amountCents: null, since: null, via: null, firstSeen: null, hintHiddenUntil: null };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const VIAS: SupportVia[] = ['webform', 'standingOrder', 'demo', 'store'];
const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : null);

/** Gespeicherten Stand prüfen; Unbekanntes fällt auf den Standard zurück. */
export function parseSupport(v: unknown): SupportState {
  if (!v || typeof v !== 'object') return DEFAULT_SUPPORT;
  const o = v as Record<string, unknown>;
  const amount = typeof o.amountCents === 'number' && Number.isInteger(o.amountCents) && supportAmountError(o.amountCents) === null ? o.amountCents : null;
  const via = VIAS.includes(o.via as SupportVia) ? (o.via as SupportVia) : null;
  const active = o.active === true && amount !== null;
  return { active, amountCents: active ? amount : null, since: active ? day(o.since) : null, via: active ? via : null, firstSeen: day(o.firstSeen), hintHiddenUntil: day(o.hintHiddenUntil) };
}

/** Fehlertext für einen Betrag oder null, wenn er passt. */
export function supportAmountError(cents: number | null): string | null {
  if (cents === null || !Number.isFinite(cents)) return 'Bitte einen Betrag wie 1,99 oder 5 eingeben.';
  if (cents < SUPPORT_MIN_CENTS) return 'Der Mindestbetrag ist 1,99 € im Monat.';
  if (cents > SUPPORT_MAX_CENTS) return 'Bitte höchstens 1.000 € im Monat eingeben.';
  return null;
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

export const startSupport = (s: SupportState, amountCents: number, via: SupportVia, today: string): SupportState =>
  ({ ...s, active: true, amountCents, via, since: today });

/** „Ich unterstütze nicht mehr“: nur der lokale Vermerk; die Kündigung selbst läuft beim Zahlungsweg. */
export const endSupport = (s: SupportState): SupportState => ({ ...s, active: false, amountCents: null, via: null, since: null });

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
