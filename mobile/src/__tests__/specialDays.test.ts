import { remindersFor } from '../domain/specialDays';
import { SpecialDay } from '../domain/types';

const day = (date: string, kind: SpecialDay['kind'], id = 'x'): SpecialDay => ({ date, id, title: 'T', hint: 'H', kind, verse: null });
const NOW = new Date(2026, 11, 15, 12, 0, 0).getTime();

describe('remindersFor', () => {
  it('erinnert an Fastentage am Vorabend um 19 Uhr', () => {
    const [r] = remindersFor([day('2026-12-22', 'fasten')], NOW);
    expect(r.at.getDate()).toBe(21); expect(r.at.getHours()).toBe(19); expect(r.title).toBe('Morgen: T');
  });
  it('erinnert an Feste am selben Morgen um 8 Uhr', () => {
    const [r] = remindersFor([day('2026-12-22', 'fest')], NOW);
    expect(r.at.getDate()).toBe(22); expect(r.at.getHours()).toBe(8);
  });
  it('überspringt Hinweise und vergangene Zeitpunkte', () => {
    expect(remindersFor([day('2026-12-22', 'info'), day('2026-12-15', 'fasten'), day('2026-12-14', 'fest')], NOW)).toHaveLength(0);
  });
  it('begrenzt die Zahl und sortiert nach Zeit', () => {
    const many = Array.from({ length: 60 }, (_, i) => day(`2027-01-${String((i % 28) + 1).padStart(2, '0')}`, 'fest', `d${i}`));
    const out = remindersFor(many, NOW);
    expect(out).toHaveLength(40);
    expect(out.every((r, i) => i === 0 || out[i - 1].at <= r.at)).toBe(true);
  });
});
