import { donationFormUrl } from '../domain/donation';

describe('donationFormUrl', () => {
  it('füllt den Betrag vor', () => expect(donationFormUrl(25)).toBe('https://www.dmzberlin.de/spende?amount=25#spendenformular'));
  it('rundet auf ganze Euro', () => expect(donationFormUrl(12.5)).toContain('amount=13'));
  it('lässt den Betrag ohne gültige Angabe weg', () => {
    expect(donationFormUrl(null)).toBe('https://www.dmzberlin.de/spende#spendenformular');
    expect(donationFormUrl(0)).toBe('https://www.dmzberlin.de/spende#spendenformular');
  });
});
