import { SpecialDay } from './types';

const PREFIX = 'special-';
const MAX = 40; // iOS merkt sich höchstens 64 geplante Mitteilungen; die Gebetserinnerungen brauchen ebenfalls Platz.

export type Reminder = { id: string; at: Date; title: string; body: string };

/**
 * Wann erinnert wird: Fastentage am Abend davor um 19 Uhr, Feste und besondere Nächte morgens um 8 Uhr.
 * Reine Funktion, damit sie sich ohne Handy testen lässt. `info`-Tage (zum Beispiel Freitag) lösen keine Erinnerung aus.
 */
export function remindersFor(days: SpecialDay[], now: number): Reminder[] {
  const out: Reminder[] = [];
  for (const d of days) {
    if (d.kind === 'info') continue;
    const [y, m, dd] = d.date.split('-').map(Number);
    // Ortszeit des Handys; die Gemeinde ist in Berlin, das Handy dort ebenfalls.
    const at = d.kind === 'fasten' ? new Date(y, m - 1, dd - 1, 19, 0, 0) : new Date(y, m - 1, dd, 8, 0, 0);
    if (at.getTime() <= now) continue;
    out.push({ id: `${PREFIX}${d.date}-${d.id}`, at, title: d.kind === 'fasten' ? `Morgen: ${d.title}` : d.title, body: d.hint });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX);
}

