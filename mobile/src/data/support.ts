import { useEffect, useRef } from 'react';
import type { Api } from './api';
import type { Route } from '../navigation/navigation';
import { markSynced, SupportState, supportSync, SupportVia } from '../domain/support';

/**
 * Zahlungsweg für die freiwillige Unterstützung (README, Abschnitt 21), austauschbar.
 *
 * - `webform` (Standard): monatliche Spende über das Spendenformular der Gemeinde-Webseite (FundraisingBox, SEPA,
 *   Karte, PayPal) im WebView; Betrag und „Monatlich“ werden vorausgefüllt. Echtes Geld, mit Spendenquittung,
 *   keine Store-Gebühr. Passt zur Play-Richtlinie, die steuerbegünstigte Spenden ausdrücklich nicht über Play Billing laufen lässt.
 * - `demo`: nur zum Ausprobieren der Oberfläche, es fließt kein Geld (EXPO_PUBLIC_SUPPORT_PROVIDER=demo).
 * - `store` (nicht gebaut): Abo über Google Play Billing / App Store, nur sinnvoll, wenn die Unterstützung keine
 *   steuerbegünstigte Spende ist. Eine Umsetzung bräuchte eine native Bibliothek (z. B. expo-iap) und ein Backend zur Belegprüfung.
 */
export type SupportBegin =
  /** Unterseite öffnen (z. B. Formular), der Abschluss kommt von dort. */
  | { type: 'open'; route: Route }
  /** Sofort abgeschlossen (Demo, später Store-Kauf). */
  | { type: 'done'; via: SupportVia }
  | { type: 'failed'; message: string };

export interface SupportPayments {
  readonly kind: 'webform' | 'demo';
  /** Kurzer Satz unter dem Knopf: wie bezahlt wird. */
  readonly payNote: string;
  /** Wie man wieder aufhört. */
  readonly cancelNote: string;
  begin(amountCents: number): Promise<SupportBegin>;
}

export const webFormSupport: SupportPayments = {
  kind: 'webform',
  payNote: 'Sicher über das Spendenformular der Webseite: SEPA-Lastschrift, Karte oder PayPal (PayPal ab 5 €), mit Spendenquittung.',
  cancelNote: 'Kündigen geht jederzeit formlos über die Gemeinde (Kontakt unten im Profil).',
  begin: async (amountCents) => ({ type: 'open', route: { name: 'donateForm', amount: amountCents / 100, monthly: true } }),
};

export const demoSupport: SupportPayments = {
  kind: 'demo',
  payNote: 'Demo: Es wird nichts bezahlt. Die echte App nutzt das Spendenformular der Webseite.',
  cancelNote: 'Demo: Beenden setzt nur den Vermerk auf diesem Gerät zurück.',
  begin: async () => ({ type: 'done', via: 'demo' }),
};

/** Wahl beim Bauen; ohne Angabe das echte Spendenformular. */
export const supportPayments: SupportPayments = process.env.EXPO_PUBLIC_SUPPORT_PROVIDER === 'demo' ? demoSupport : webFormSupport;

/**
 * Hält die Meldung an die Verwaltung aktuell (README, Abschnitt 21): sendet Beginn, Änderung und Ende, sobald sich der
 * Stand ändert, und beim nächsten Start erneut, wenn es ohne Netz nicht geklappt hat. Fehler bleiben still, weil
 * die Meldung freiwillig ist und die Person nichts tun muss; nichts davon sperrt oder verzögert die App.
 */
export function useSupportSync(api: Api, ready: boolean, signedIn: boolean, support: SupportState, update: (f: (s: SupportState) => SupportState) => void) {
  const busy = useRef(false);
  useEffect(() => {
    if (!ready || busy.current) return;
    const action = supportSync(support, signedIn);
    if (!action) return;
    busy.current = true;
    const via = action.type === 'put' ? (action.via === 'standingOrder' ? 'standingOrder' : 'webform') : null;
    const run = action.type === 'end' ? api.endSupport(action.id) : api.reportSupport(action.id, action.amountCents, via!, action.share);
    run.then(() => update((s) => markSynced(s, action)))
      .catch((e) => console.warn('Unterstützung konnte nicht gemeldet werden', e))
      .finally(() => { busy.current = false; });
  }, [api, ready, signedIn, support, update]);
}
