import { tr } from '../i18n/lang';
import { hijriOf } from './hijri';
import { SpecialDay } from './types';

/**
 * Besondere Tage des islamischen Jahres. Das Hijri-Datum kommt vom geprüften Paket `@umalqura/core` (Umm al-Qura);
 * nur die Auswahl der Tage und die Texte stehen hier. Aufgenommen sind Tage mit klarer Überlieferung, umstrittene Nächte
 * (15. Schaban, Mawlid, Isra und Miradsch) fehlen bewusst. Der tatsächliche Beginn kann je nach Mondsichtung um einen Tag abweichen.
 */
export type Slot = 'eve' | 'morning' | 'evening';
export type Remind = { slot: Slot; title: string; body: string };
export type Day = SpecialDay & { remind: Remind[] };

/** Vers zu Fastentagen ohne eigenen Vers (Montag/Donnerstag, Aschura, Schawwal): der Vers über das Fasten, ganz (Auswahl der App). */
export const FASTING_VERSE = '2:183';

/** An Festtagen und den Tagen des Taschrik ist Fasten verboten. */
const noFast = (m: number, d: number) => (m === 10 && d === 1) || (m === 12 && d >= 10 && d <= 13);
/** Klar statt „Weißer Tag 1 von 3“: welcher der drei empfohlenen Fastentage es ist. */
const WHITE_TITLE = ['Weiße Tage: erster von drei Fastentagen', 'Weiße Tage: zweiter von drei Fastentagen', 'Weiße Tage: letzter von drei Fastentagen'] as const;
const p2 = (n: number) => String(n).padStart(2, '0');

export function specialDaysBetween(fromKey: string, toKey: string): Day[] {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const end = new Date(ty, tm - 1, td, 12).getTime();
  const out: Day[] = [];
  for (let cur = new Date(fy, fm - 1, fd, 12); cur.getTime() <= end; cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1, 12)) {
    const date = `${cur.getFullYear()}-${p2(cur.getMonth() + 1)}-${p2(cur.getDate())}`;
    const h = hijriOf(cur.getFullYear(), cur.getMonth() + 1, cur.getDate());
    if (!h) continue;
    const { m, d } = h;
    const wd = cur.getDay();
    const add = (id: string, title: string, hint: string, kind: SpecialDay['kind'], verse: string | null, remind: Remind[] = []) => out.push({ date, id, title: tr(title), hint: tr(hint), kind, verse, message: remind[0] ? tr(remind[0].body) : null, remind: remind.map((r) => ({ ...r, title: tr(r.title), body: tr(r.body) })) });

    if ((wd === 1 || wd === 4) && m !== 9 && !noFast(m, d) && !(d >= 13 && d <= 15)) {
      const name = wd === 1 ? 'Montag' : 'Donnerstag';
      add('mon-thu', tr('{0}: Fastentag', tr(name)), 'Freiwilliges Fasten: Montags und donnerstags werden die Taten vorgelegt, und der Prophet ﷺ wollte dabei fasten (Tirmidhi).', 'fasten', FASTING_VERSE,
        [{ slot: 'eve', title: tr('Morgen ist {0}', tr(name)), body: 'Der Prophet ﷺ fastete gern an diesem Tag. Wenn du magst: Niyya fassen und Suhur nicht vergessen.' }]);
    }
    if (wd === 5) add('friday', 'Freitag (Dschumua)', 'Freitagsgebet; Sure al-Kahf zu lesen ist empfohlen.', 'info', '18:1');
    if (d >= 13 && d <= 15 && m !== 9 && !noFast(m, d)) {
      const n = d - 12;
      add('white-days', WHITE_TITLE[n - 1], 'Am 13., 14. und 15. jedes Hijri-Monats ist Fasten empfohlen (Ayyam al-Bid, „weiße Tage“, wegen des Vollmonds).', 'fasten', '2:183',
        [{ slot: 'eve', title: n === 1 ? 'Morgen beginnen die weißen Tage' : tr('Morgen ist der {0}. weiße Tag', n), body: 'Drei Tage im Monat zu fasten gilt nach der Überlieferung wie das Fasten des ganzen Jahres. Ein kleiner Schritt mit großer Belohnung.' }]);
    }
    if (m === 1 && d === 1) add('new-year', 'Islamisches Neujahr', 'Beginn des neuen Hijri-Jahres.', 'info', null,
      [{ slot: 'morning', title: tr('Gesegnetes neues Jahr {0}', h.y), body: 'Ein neues Hijri-Jahr beginnt. Möge Allah es zu einem Jahr des Guten, der Gesundheit und der Rechtleitung machen.' }]);
    if (m === 1 && d === 10) add('ashura', 'Aschura', 'Empfohlen: am 10. Muharram fasten, am besten auch am 9. oder 11.', 'fasten', FASTING_VERSE,
      [{ slot: 'eve', title: 'Morgen ist Aschura', body: 'Das Fasten am Aschura-Tag sühnt nach der Überlieferung die Sünden des vergangenen Jahres. Am besten einen Tag davor oder danach dazu fasten.' }]);
    if (m === 9 && d === 1) add('ramadan', 'Beginn des Ramadan', 'Der Fastenmonat beginnt.', 'fest', '2:185',
      [{ slot: 'eve', title: 'Ramadan beginnt morgen', body: 'Ramadan Mubarak! Möge Allah uns Kraft, Geduld und Annahme schenken.' }]);
    if (m === 9 && d >= 21) {
      const odd = d % 2 === 1;
      add('last-ten', d === 27 ? 'Nacht des 27. Ramadan' : 'Letzte zehn Nächte des Ramadan',
        odd ? 'Eine der ungeraden Nächte: die Nacht der Bestimmung (Lailat al-Qadr) wird hier gesucht.' : 'Die letzten zehn Nächte: viel beten, Koran lesen und Bittgebete sprechen.', 'nacht', '97:1',
        [{ slot: 'evening', title: d === 21 ? 'Die letzten zehn Nächte beginnen' : odd ? tr('Heute Nacht: {0}. Ramadan', d) : 'Eine der letzten zehn Nächte', body: odd ? 'Eine der ungeraden Nächte, in denen die Nacht der Bestimmung gesucht wird, besser als tausend Monate. Nutze sie mit Gebet und Bittgebeten.' : 'Nutze die Nacht mit Gebet, Koran und Bittgebeten.' }]);
    }
    if (m === 10 && d === 1) add('eid-fitr', 'Zuckerfest (Eid al-Fitr)', 'Festgebet am Morgen. Das Fasten ist an diesem Tag verboten.', 'fest', '2:185', [
      { slot: 'eve', title: 'Morgen ist Eid', body: 'Vergiss die Fitra nicht, bevor du zum Festgebet gehst. Takbir sprechen: Allahu akbar, Allahu akbar, la ilaha illa llah.' },
      { slot: 'morning', title: 'Eid Mubarak!', body: 'Taqabbala llahu minna wa minkum. Möge Allah unser Fasten und unsere Gebete annehmen.' }]);
    if (m === 10 && d >= 2 && d <= 7) add('shawwal-six', 'Sechs Tage Schawwal', 'Sechs Tage im Schawwal fasten, nach dem Ramadan, ist empfohlen.', 'fasten', FASTING_VERSE,
      d === 2 ? [{ slot: 'eve', title: 'Die sechs Tage Schawwal', body: 'Wer Ramadan fastet und sechs Tage im Schawwal folgen lässt, dem gilt es wie das Fasten des ganzen Jahres.' }] : []);
    if (m === 12 && d >= 1 && d <= 9) add('dhul-hijjah', tr('Dhu l-Hiddscha: Tag {0}', d), 'Die besten Tage des Jahres: viel Gutes tun, Dhikr und Fasten.', 'info', '89:2',
      d === 1 ? [{ slot: 'morning', title: 'Die besten Tage des Jahres beginnen', body: 'Die ersten zehn Tage von Dhu l-Hiddscha: Gutes tun, Dhikr sprechen, fasten und spenden.' }] : []);
    if (m === 12 && d === 9) add('arafah', 'Tag von Arafat', 'Für alle, die nicht auf der Pilgerfahrt sind, ist das Fasten empfohlen.', 'fasten', '5:3',
      [{ slot: 'eve', title: 'Morgen ist der Tag von Arafat', body: 'Das Fasten an diesem Tag sühnt nach der Überlieferung die Sünden des vergangenen und des kommenden Jahres. Und viele Bittgebete nicht vergessen.' }]);
    if (m === 12 && d === 10) add('eid-adha', 'Opferfest (Eid al-Adha)', 'Festgebet am Morgen. Das Fasten ist an diesem Tag verboten.', 'fest', '108:2', [
      { slot: 'eve', title: 'Morgen ist Eid al-Adha', body: 'Takbir sprechen: Allahu akbar, Allahu akbar, la ilaha illa llah. Festgebet am Morgen.' },
      { slot: 'morning', title: 'Eid Mubarak!', body: 'Taqabbala llahu minna wa minkum. Möge Allah unsere guten Taten annehmen.' }]);
    if (m === 12 && d >= 11 && d <= 13) add('tashriq', 'Tage des Taschrik', 'Tage des Essens und Gedenkens Allahs. Fasten ist nicht erlaubt.', 'info', null);
  }
  return out;
}

export type Reminder = { id: string; at: Date; title: string; body: string };

/** Zeitpunkte: „eve“ am Vorabend 19 Uhr, „morning“ morgens 7:30 Uhr, „evening“ am selben Abend 18 Uhr. */
export function remindersFor(days: Day[], now: number, max = 40): Reminder[] {
  const out: Reminder[] = [];
  for (const d of days) {
    const [y, m, dd] = d.date.split('-').map(Number);
    d.remind.forEach((r, i) => {
      const at = r.slot === 'eve' ? new Date(y, m - 1, dd - 1, 19, 0, 0) : r.slot === 'evening' ? new Date(y, m - 1, dd, 18, 0, 0) : new Date(y, m - 1, dd, 7, 30, 0);
      if (at.getTime() <= now) return;
      out.push({ id: `special-${d.date}-${d.id}-${i}`, at, title: r.title, body: r.body });
    });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, max);
}
