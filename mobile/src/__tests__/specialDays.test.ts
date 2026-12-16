import { Day, remindersFor, specialDaysBetween } from '../domain/specialDays';

const ids = (days: Day[], id: string) => days.filter((d) => d.id === id);

describe('besondere Tage (Umm al-Qura über @umalqura/core)', () => {
  it('weiße Tage: 13. bis 15. Radschab 1448 = 22. bis 24. Dezember 2026', () => {
    const w = ids(specialDaysBetween('2026-12-14', '2026-12-31'), 'white-days');
    expect(w.map((d) => d.date)).toEqual(['2026-12-22', '2026-12-23', '2026-12-24']);
    expect(w[0].remind[0].title).toBe('Morgen beginnen die weißen Tage');
  });
  it('Ramadan 1448 beginnt am 8.2.2027, ohne Montag/Donnerstag-Hinweise im Fastenmonat', () => {
    const days = specialDaysBetween('2027-02-01', '2027-03-15');
    expect(ids(days, 'ramadan')[0].date).toBe('2027-02-08');
    expect(days.filter((d) => d.id === 'mon-thu' && d.date >= '2027-02-08' && d.date < '2027-03-09')).toHaveLength(0);
    expect(ids(days, 'last-ten').length).toBeGreaterThanOrEqual(9);
    expect(ids(days, 'last-ten').length).toBeLessThanOrEqual(10);
  });
  it('Eid al-Fitr: Erinnerung am Vorabend und morgens, kein Fastenhinweis am Festtag', () => {
    const eid = specialDaysBetween('2027-03-09', '2027-03-09');
    expect(eid.map((d) => d.id)).toContain('eid-fitr');
    expect(eid.some((d) => d.kind === 'fasten')).toBe(false);
    expect(eid.find((d) => d.id === 'eid-fitr')!.remind.map((r) => r.slot)).toEqual(['eve', 'morning']);
  });
  it('Arafat am 9., Opferfest am 10. Dhu l-Hiddscha, danach Taschrik ohne Fasten', () => {
    const days = specialDaysBetween('2027-05-01', '2027-06-30');
    const arafah = ids(days, 'arafah')[0], adha = ids(days, 'eid-adha')[0];
    expect(adha.date > arafah.date).toBe(true);
    expect(days.filter((d) => d.date >= adha.date && d.date <= ids(days, 'tashriq').at(-1)!.date && d.kind === 'fasten')).toHaveLength(0);
  });
  it('läuft fortlaufend über Jahre, jedes Jahr einmal Aschura', () => {
    const n = ids(specialDaysBetween('2027-01-01', '2029-12-31'), 'ashura').length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(4);
  });
  it('außerhalb der Tabelle des Kalenders: leer statt Absturz', () => {
    expect(specialDaysBetween('2100-01-01', '2100-01-10')).toEqual([]);
  });
});

describe('remindersFor', () => {
  const NOW = new Date(2026, 11, 15, 12, 0, 0).getTime();
  const white = specialDaysBetween('2026-12-20', '2026-12-26');
  it('Fastentage: Vorabend 19 Uhr, mit warmem Text statt „Morgen: Donnerstag“', () => {
    const r = remindersFor(white, NOW).find((x) => x.title === 'Morgen beginnen die weißen Tage')!;
    expect(r.at.getDate()).toBe(21); expect(r.at.getHours()).toBe(19);
    expect(r.body.length).toBeGreaterThan(40);
  });
  it('vergangene Zeitpunkte entfallen, Liste ist begrenzt und sortiert', () => {
    const many = specialDaysBetween('2026-12-16', '2027-06-30');
    const out = remindersFor(many, NOW, 10);
    expect(out).toHaveLength(10);
    expect(out.every((r, i) => r.at.getTime() > NOW && (i === 0 || out[i - 1].at <= r.at))).toBe(true);
  });
});
