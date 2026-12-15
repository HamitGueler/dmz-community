import { formatCents, initials, parseEuroToCents, percent } from '../domain/format';

describe('Geld in Cent', () => {
  it('formatiert deutsch', () => {
    expect(formatCents(1_245_000)).toBe('12.450 €');
    expect(formatCents(1_245_050)).toBe('12.450,50 €');
    expect(formatCents(5)).toBe('0,05 €');
    expect(formatCents(0)).toBe('0 €');
    expect(formatCents(-250)).toBe('-2,50 €');
  });
  it('liest Eingaben als Cent', () => {
    expect(parseEuroToCents('20.000')).toBe(2_000_000);
    expect(parseEuroToCents('12.450,50')).toBe(1_245_050);
    expect(parseEuroToCents('12450,5')).toBe(1_245_050);
    expect(parseEuroToCents('7 €')).toBe(700);
    expect(parseEuroToCents('0')).toBe(0);
  });
  it('lehnt Ungültiges ab', () => {
    for (const bad of ['', 'abc', '1,234', '1.00', '-5', '1..000', '12,5,0']) expect(parseEuroToCents(bad)).toBeNull();
  });
  it('rechnet Prozent begrenzt', () => {
    expect(percent(1_245_000, 2_000_000)).toBe(62);
    expect(percent(3, 2)).toBe(100);
    expect(percent(1, 0)).toBe(0);
  });
  it('bildet Initialen', () => {
    expect(initials('Ahmet Kaya')).toBe('AK');
    expect(initials('  selin ')).toBe('S');
    expect(initials('')).toBe('?');
  });
});
