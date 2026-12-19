/** Spendenformular der Gemeinde-Webseite (Zahlung über FundraisingBox); README Abschnitt 14. */
export const DONATION_FORM_URL = 'https://www.dmzberlin.de/spende';

/**
 * Adresse des Formulars. Die Seite liest `?amount=` nur für den Dank nach der Zahlung („Spende von 25 €“), nicht für
 * das Formular; vorausgefüllt wird im WebView per Skript (`donationPrefillScript` in `domain/support.ts`).
 */
export const donationFormUrl = (amountEuro?: number | null): string => {
  if (!amountEuro || amountEuro <= 0) return `${DONATION_FORM_URL}#spendenformular`;
  const v = Number.isInteger(amountEuro) ? String(amountEuro) : amountEuro.toFixed(2);
  return `${DONATION_FORM_URL}?amount=${v}#spendenformular`;
};
