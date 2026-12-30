import { remainingText, berlinOffsetMinutes, berlinParts, berlinToIso, dayKey, firstWeekdayMonday0, formatTime, parseDateInput, parseTimeInput, postedTime, postedLabel, untilText } from '../domain/time';

describe('Berliner Zeit', () => {
  it('kennt Winter- und Sommerzeit samt Umstellung 2026', () => {
    expect(berlinOffsetMinutes(Date.UTC(2026, 11, 14, 12))).toBe(60);
    expect(berlinOffsetMinutes(Date.UTC(2026, 5, 21, 12))).toBe(120);
    // Umstellung: 29.03.2026 01:00 UTC und 25.10.2026 01:00 UTC
    expect(berlinOffsetMinutes(Date.UTC(2026, 2, 29, 0, 59))).toBe(60);
    expect(berlinOffsetMinutes(Date.UTC(2026, 2, 29, 1, 0))).toBe(120);
    expect(berlinOffsetMinutes(Date.UTC(2026, 9, 25, 0, 59))).toBe(120);
    expect(berlinOffsetMinutes(Date.UTC(2026, 9, 25, 1, 0))).toBe(60);
  });
  it('zeigt UTC als Berliner Wandzeit', () => {
    expect(formatTime('2026-12-19T12:00:00Z')).toBe('13:00');
    expect(formatTime('2026-06-19T12:00:00Z')).toBe('14:00');
    expect(dayKey('2026-12-19T23:30:00Z')).toBe('2026-12-20'); // nach Mitternacht in Berlin
    expect(berlinParts('2026-12-19T12:00:00Z').weekday).toBe(6); // Samstag
  });
  it('rechnet Berliner Zeit zurück nach UTC', () => {
    expect(berlinToIso(2026, 11, 19, 13, 0)).toBe('2026-12-19T12:00:00.000Z');
    expect(berlinToIso(2026, 5, 19, 14, 0)).toBe('2026-06-19T12:00:00.000Z');
    expect(berlinToIso(2026, 2, 29, 2, 30)).toBeNull(); // Lücke bei der Umstellung
  });
  it('liest Eingaben streng', () => {
    expect(parseDateInput('19.12.2026')).toEqual([2026, 11, 19]);
    expect(parseDateInput('31.02.2026')).toBeNull();
    expect(parseDateInput('2026-12-19')).toBeNull();
    expect(parseTimeInput('9:05')).toEqual([9, 5]);
    expect(parseTimeInput('24:00')).toBeNull();
    expect(parseTimeInput('12:60')).toBeNull();
  });
  it('rechnet den Kalender', () => {
    expect(firstWeekdayMonday0(2026, 11)).toBe(1); // 1. Dezember 2026 ist ein Dienstag
  });
  it('formuliert Abstände', () => {
    const now = Date.UTC(2026, 11, 14, 12, 0);
    expect(postedTime('2026-12-14T10:00:00Z', now)).toBe('Heute, 11:00');
    expect(postedTime('2026-12-13T23:30:00Z', now)).toBe('Heute, 00:30'); // Berliner Tag, nicht UTC
    expect(postedTime('2026-12-13T11:00:00Z', now)).toBe('Gestern, 12:00');
    expect(postedTime('2026-06-01T16:05:00Z', now)).toBe('01.06., 18:05');
    expect(postedTime('2025-12-31T12:00:00Z', now)).toBe('31.12.2025');
    expect(postedLabel('2026-12-13T11:00:00Z')).toBe('Veröffentlicht am 13.12.2026 um 12:00 Uhr');
    expect(untilText('2026-12-14T13:12:00Z', now)).toBe('in 1 Std 12 Min');
    expect(untilText('2026-12-14T12:20:00Z', now)).toBe('in 20 Min');
  });
  it('formuliert Fristen', () => {
    const now = Date.UTC(2026, 11, 14, 12, 0);
    expect(remainingText('2027-01-09T12:00:00Z', now)).toBe('noch 26 Tage');
    expect(remainingText('2026-12-14T21:00:00Z', now)).toBe('noch 9 Std');
    expect(remainingText('2026-12-14T12:20:00Z', now)).toBe('noch 20 Min');
    expect(remainingText('2026-12-13T12:00:00Z', now)).toBe('beendet');
  });
});
