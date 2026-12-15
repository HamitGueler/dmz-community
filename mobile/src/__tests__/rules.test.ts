import { nextPrayer } from '../domain/prayer';
import { canSee, isActiveMember, isAdmin, matchesFilter } from '../domain/rules';
import { Post, PrayerDay, Profile } from '../domain/types';

const profile = (status: Profile['status'], role: Profile['role'] = 'member'): Profile => ({ id: '1', email: 'a@b.de', displayName: 'A', role, status });

describe('Sichtbarkeit (nur Demo-Modus)', () => {
  it('öffentlich sieht jeder, Mitglieder-Inhalte nur aktive Mitglieder', () => {
    expect(canSee('public', null)).toBe(true);
    expect(canSee('members', null)).toBe(false);
    expect(canSee('members', profile('pending'))).toBe(false);
    expect(canSee('members', profile('blocked'))).toBe(false);
    expect(canSee('members', profile('active'))).toBe(true);
  });
  it('Admin nur aktiv und mit Rolle', () => {
    expect(isAdmin(profile('active', 'admin'))).toBe(true);
    expect(isAdmin(profile('blocked', 'admin'))).toBe(false);
    expect(isAdmin(profile('active'))).toBe(false);
    expect(isActiveMember(null)).toBe(false);
  });
  it('filtert den Feed nach Art', () => {
    const p = { kind: 'event' } as Post;
    expect(matchesFilter(p, 'all')).toBe(true);
    expect(matchesFilter(p, 'event')).toBe(true);
    expect(matchesFilter(p, 'family')).toBe(false);
  });
});

describe('Nächstes Gebet', () => {
  const t = (id: string, hhmm: string) => ({ id, name: id, arabic: '', time: hhmm, at: `2026-12-14T${hhmm}:00+01:00` });
  const day: PrayerDay = { date: '2026-12-14', hijri: '', times: [t('fajr', '06:03'), t('sunrise', '08:10'), t('dhuhr', '12:02'), t('asr', '13:36'), t('maghrib', '15:52'), t('isha', '17:53')] };
  it('überspringt den Sonnenaufgang und findet das folgende Gebet', () => {
    expect(nextPrayer(day, Date.parse('2026-12-14T07:00:00+01:00'))?.id).toBe('dhuhr');
    expect(nextPrayer(day, Date.parse('2026-12-14T05:00:00+01:00'))?.id).toBe('fajr');
    expect(nextPrayer(day, Date.parse('2026-12-14T13:36:00+01:00'))?.id).toBe('maghrib');
  });
  it('gibt nach Ischa null zurück', () => {
    expect(nextPrayer(day, Date.parse('2026-12-14T20:00:00+01:00'))).toBeNull();
  });
});
