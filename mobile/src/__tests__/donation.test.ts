import { donationFormUrl } from '../domain/donation';

describe('donationFormUrl', () => {
  it('hängt den Betrag an', () => expect(donationFormUrl(25)).toBe('https://www.dmzberlin.de/spende?amount=25#spendenformular'));
  it('behält Cent für den Dank der Seite', () => expect(donationFormUrl(12.5)).toContain('amount=12.50'));
  it('füllt im Text der Adresse nur den Dank, nicht das Formular', () => expect(donationFormUrl(25)).toMatch(/amount=25#/));
  it('lässt den Betrag ohne gültige Angabe weg', () => {
    expect(donationFormUrl(null)).toBe('https://www.dmzberlin.de/spende#spendenformular');
    expect(donationFormUrl(0)).toBe('https://www.dmzberlin.de/spende#spendenformular');
  });
});
