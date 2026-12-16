/** Spendenformular der Gemeinde-Webseite (Zahlung über FundraisingBox); README Abschnitt 14. */
export const DONATION_FORM_URL = 'https://www.dmzberlin.de/spende';

/** Adresse des Formulars; `amount` (ganze Euro) füllt den Betrag vor, die Seite liest `?amount=`. */
export const donationFormUrl = (amountEuro?: number | null): string =>
  `${DONATION_FORM_URL}${amountEuro && amountEuro > 0 ? `?amount=${Math.round(amountEuro)}` : ''}#spendenformular`;
