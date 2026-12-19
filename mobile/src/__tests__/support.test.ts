import { parseSettings } from '../domain/settings';
import {
  addDays, buildSupportReport, DEFAULT_SUPPORT, donationPrefillScript, endSupport, hideHint, HINT_AFTER_DAYS, HINT_SNOOZE_DAYS, markSynced,
  nearestStep, newPledgeId, parseSupport, PledgeRow, setReport, showSupportHint, startSupport, stepAt, SUPPORT_MIN_CENTS, SUPPORT_STEPS,
  supportAmountError, supporterInputError, supportSync, withFirstSeen,
} from '../domain/support';
import { demoSupport, webFormSupport } from '../data/support';
import { donationFormUrl } from '../domain/donation';
import { usageForRoute } from '../domain/usage';
import { AR } from '../i18n/catalog.ar';
import { TR } from '../i18n/catalog.tr';

const ID1 = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';

describe('Betrag', () => {
  it('nimmt ab 1,99 € an und lehnt weniger ab', () => {
    expect(SUPPORT_MIN_CENTS).toBe(199);
    expect(supportAmountError(199)).toBeNull();
    expect(supportAmountError(5000)).toBeNull();
    expect(supportAmountError(198)).toMatch(/Mindestbetrag/);
    expect(supportAmountError(0)).toMatch(/Mindestbetrag/);
    expect(supportAmountError(null)).toMatch(/Betrag wie/);
    expect(supportAmountError(100_001)).toMatch(/höchstens/);
  });
  it('alle Reglerstufen sind gültig, aufsteigend und beginnen bei 1,99 €', () => {
    expect(SUPPORT_STEPS[0]).toBe(SUPPORT_MIN_CENTS);
    for (const t of SUPPORT_STEPS) expect(supportAmountError(t)).toBeNull();
    expect([...SUPPORT_STEPS].sort((a, b) => a - b)).toEqual([...SUPPORT_STEPS]);
  });
  it('Regler: Position und bisheriger Betrag finden die passende Stufe', () => {
    expect(stepAt(0)).toBe(0);
    expect(stepAt(1)).toBe(SUPPORT_STEPS.length - 1);
    expect(stepAt(-3)).toBe(0);
    expect(stepAt(Number.NaN)).toBe(0);
    expect(SUPPORT_STEPS[nearestStep(499)]).toBe(500);
    expect(nearestStep(null)).toBe(0);
    expect(SUPPORT_STEPS[nearestStep(99_999)]).toBe(5000);
  });
});

describe('Hinweis auf Start', () => {
  const first = '2026-12-01';
  const s = withFirstSeen(DEFAULT_SUPPORT, first);
  it('erscheint erst nach einer Woche', () => {
    expect(showSupportHint(DEFAULT_SUPPORT, '2027-01-01')).toBe(false);
    expect(showSupportHint(s, addDays(first, HINT_AFTER_DAYS - 1))).toBe(false);
    expect(showSupportHint(s, addDays(first, HINT_AFTER_DAYS))).toBe(true);
  });
  it('bleibt nach dem Ausblenden 90 Tage weg', () => {
    const hidden = hideHint(s, '2026-12-10');
    expect(hidden.hintHiddenUntil).toBe(addDays('2026-12-10', HINT_SNOOZE_DAYS));
    expect(showSupportHint(hidden, '2027-03-10')).toBe(false);
    expect(showSupportHint(hidden, addDays('2026-12-10', HINT_SNOOZE_DAYS + 1))).toBe(true);
  });
  it('nie für Unterstützer, nach dem Beenden wieder', () => {
    const on = startSupport(s, 199, 'webform', '2026-12-18', ID1);
    expect(showSupportHint(on, '2027-06-01')).toBe(false);
    expect(showSupportHint(endSupport(on), '2027-06-01')).toBe(true);
  });
  it('überschreibt einen gemerkten ersten Tag nicht', () => {
    expect(withFirstSeen(s, '2027-05-05').firstSeen).toBe(first);
  });
  it('rechnet Tage über Monats- und Jahresgrenzen', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('Gespeicherter Stand', () => {
  it('liest gültige Werte und verwirft kaputte', () => {
    const on = startSupport(withFirstSeen(DEFAULT_SUPPORT, '2026-12-01'), 499, 'standingOrder', '2026-12-18', ID1);
    expect(parseSupport(JSON.parse(JSON.stringify(on)))).toEqual(on);
    expect(parseSupport(null)).toEqual(DEFAULT_SUPPORT);
    expect(parseSupport({ active: true, amountCents: 50, via: 'webform' }).active).toBe(false);
    expect(parseSupport({ active: true, amountCents: 199, via: 'bitcoin', since: 'gestern' })).toMatchObject({ active: true, via: null, since: null });
    expect(parseSupport({ firstSeen: '1.12.2026' }).firstSeen).toBeNull();
  });
  it('ist Teil der Einstellungen, alter Stand ohne Feld bleibt lesbar', () => {
    expect(parseSettings(JSON.stringify({ language: 'tr' })).support).toEqual(DEFAULT_SUPPORT);
    const raw = JSON.stringify({ support: { active: true, amountCents: 999, via: 'webform', since: '2026-12-18', firstSeen: '2026-12-01', hintHiddenUntil: null } });
    expect(parseSettings(raw).support.amountCents).toBe(999);
  });
});

describe('Meldung an die Verwaltung', () => {
  const on = startSupport(DEFAULT_SUPPORT, 199, 'webform', '2026-12-18', ID1);
  it('meldet neu begonnene Unterstützung ohne Namen und vermerkt den Erfolg', () => {
    const a = supportSync(on, true);
    expect(a).toEqual({ type: 'put', id: ID1, amountCents: 199, via: 'webform', share: false });
    const done = markSynced(on, a!);
    expect(done.reported).toBe(true);
    expect(supportSync(done, true)).toBeNull();
  });
  it('mit Namen nur, wenn angemeldet', () => {
    const named = setReport(on, 'named', ID2);
    expect(named.pledgeId).toBe(ID1);
    expect(supportSync(named, true)).toMatchObject({ share: true });
    expect(supportSync(named, false)).toMatchObject({ share: false });
  });
  it('Betrag ändern behält Kennung und Beginn und meldet neu', () => {
    const synced = markSynced(on, supportSync(on, false)!);
    const changed = startSupport(synced, 500, 'webform', '2027-02-01', ID2);
    expect(changed).toMatchObject({ pledgeId: ID1, since: '2026-12-18', amountCents: 500, reported: false });
    // Eine ältere Sendung (199) darf den neuen Stand nicht als gemeldet markieren.
    expect(markSynced(changed, { type: 'put', id: ID1, amountCents: 199, via: 'webform', share: false }).reported).toBe(false);
  });
  it('Beenden meldet das Ende, auch später ohne Netz', () => {
    const synced = markSynced(on, supportSync(on, false)!);
    const ended = endSupport(synced);
    expect(supportSync(ended, false)).toEqual({ type: 'end', id: ID1 });
    expect(markSynced(ended, { type: 'end', id: ID1 }).pendingEnd).toBeNull();
    // Nie gemeldet: nichts zu beenden.
    expect(supportSync(endSupport(on), false)).toBeNull();
  });
  it('„Nicht melden“ zieht eine Meldung zurück, wieder an beginnt eine neue Kennung', () => {
    const synced = markSynced(on, supportSync(on, false)!);
    const off = setReport(synced, 'off', ID2);
    expect(off).toMatchObject({ pledgeId: null, pendingEnd: ID1 });
    const cleared = markSynced(off, { type: 'end', id: ID1 });
    expect(supportSync(cleared, true)).toBeNull();
    const back = setReport(cleared, 'anon', ID2);
    expect(supportSync(back, true)).toMatchObject({ type: 'put', id: ID2 });
    // Beginn bei „Nicht melden“: keine Kennung, keine Meldung.
    expect(startSupport(cleared, 300, 'webform', '2027-01-01', ID2).pledgeId).toBeNull();
  });
  it('Kennungen sind zufällige UUID v4 und werden beim Lesen geprüft', () => {
    const idv4 = newPledgeId();
    expect(idv4).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newPledgeId()).not.toBe(idv4);
    expect(parseSupport({ ...on, pledgeId: 'gerät-123', reported: true })).toMatchObject({ pledgeId: null, reported: false });
    expect(parseSupport({ report: 'alle' }).report).toBe('anon');
  });
});

describe('Statistik wie im Backend', () => {
  const row = (o: Partial<PledgeRow>): PledgeRow => ({ id: 'x', source: 'app', amountCents: 199, via: 'webform', startedOn: '2026-10-05', endedOn: null, userName: null, label: null, ...o });
  it('zählt aktive, Summe, Durchschnitt und Monate', () => {
    const r = buildSupportReport([
      row({ id: 'a', amountCents: 400, startedOn: '2026-10-05', endedOn: '2026-12-02' }),
      row({ id: 'b', amountCents: 199, startedOn: '2026-12-01' }),
      row({ id: 'c', amountCents: 500, via: 'standingOrder', startedOn: '2026-11-01', userName: 'Ahmet Kaya' }),
      row({ id: 'd', source: 'admin', amountCents: 1000, via: 'other', startedOn: '2026-11-15', label: 'A. K.' }),
      row({ id: 'alt', startedOn: '2024-01-01', endedOn: '2024-03-01' }),
    ], '2026-12-10', 3);
    expect(r).toMatchObject({ active: 3, monthlyCents: 1699, averageCents: 566, fromApp: 2, fromAdmin: 1, anonymous: 1, byVia: { webform: 1, standingOrder: 1, other: 1 } });
    expect(r.months).toEqual([
      { month: '2026-10', active: 1, started: 1, ended: 0, monthlyCents: 400 },
      { month: '2026-11', active: 3, started: 2, ended: 0, monthlyCents: 1900 },
      { month: '2026-12', active: 3, started: 1, ended: 1, monthlyCents: 1699 },
    ]);
    expect(r.supporters.map((s) => [s.name, s.id])).toEqual([['A. K.', 'd'], ['Ahmet Kaya', null]]);
  });
  it('prüft Einträge der Verwaltung', () => {
    const ok = { amountCents: 500, via: 'other' as const, startedOn: '2026-11-01', endedOn: null, label: '' };
    expect(supporterInputError(ok, '2026-12-10')).toBeNull();
    expect(supporterInputError({ ...ok, amountCents: 100 }, '2026-12-10')).toMatch(/Mindestbetrag/);
    expect(supporterInputError({ ...ok, startedOn: '2026-12-11' }, '2026-12-10')).toMatch(/Zukunft/);
    expect(supporterInputError({ ...ok, endedOn: '2026-10-01' }, '2026-12-10')).toMatch(/Ende/);
    expect(supporterInputError({ ...ok, label: 'x'.repeat(81) }, '2026-12-10')).toMatch(/80/);
  });
});

describe('Zahlungsweg', () => {
  it('Webformular öffnet das Spendenformular monatlich mit Betrag', async () => {
    const r = await webFormSupport.begin(199);
    expect(r).toEqual({ type: 'open', route: { name: 'donateForm', amount: 1.99, monthly: true } });
    expect(usageForRoute({ name: 'donateForm', monthly: true })).toEqual({ event: 'supportOpen' });
    expect(usageForRoute({ name: 'support' })).toEqual({ event: 'supportView' });
  });
  it('Demo schließt ohne Zahlung ab', async () => {
    expect(await demoSupport.begin(499)).toEqual({ type: 'done', via: 'demo' });
  });
  it('Formularadresse trägt Cent-Beträge für den Dank der Seite', () => {
    expect(donationFormUrl(1.99)).toBe('https://www.dmzberlin.de/spende?amount=1.99#spendenformular');
    expect(donationFormUrl(25)).toBe('https://www.dmzberlin.de/spende?amount=25#spendenformular');
    expect(donationFormUrl()).toBe('https://www.dmzberlin.de/spende#spendenformular');
  });
});

describe('Vorausfüllen des Formulars', () => {
  /** Kleines Formular wie auf dmzberlin.de/spende (Stand 18.12.2026). */
  function page() {
    const fields: Record<string, { value: string; attrs: Record<string, string>; events: string[] }> = {
      custom_amount: { value: '', attrs: { step: '0.5' }, events: [] },
      payment_interval: { value: '0', attrs: {}, events: [] },
    };
    const el = (id: string) => (fields[id] ? {
      get value() { return fields[id].value; }, set value(v: string) { fields[id].value = v; },
      setAttribute: (k: string, v: string) => { fields[id].attrs[k] = v; },
      dispatchEvent: (e: { type: string }) => { fields[id].events.push(e.type); return true; },
    } : null);
    const doc = { getElementById: (id: string) => (id === 'spendenformular' ? { scrollIntoView: () => undefined } : el(id)) };
    return { fields, doc };
  }
  const run = (script: string, doc: unknown) => {
    new Function('document', 'Event', 'setTimeout', script)(doc, class { constructor(public type: string) {} }, () => undefined);
  };
  it('setzt 1,99 € monatlich und erlaubt Cent-Schritte', () => {
    const { fields, doc } = page();
    run(donationPrefillScript(199, true), doc);
    expect(fields.custom_amount.value).toBe('1.99');
    expect(fields.custom_amount.attrs.step).toBe('0.01');
    expect(fields.custom_amount.events).toEqual(['input', 'change']);
    expect(fields.payment_interval.value).toBe('1');
  });
  it('einmalige Spende über 25 € lässt den Schritt und wählt einmalig', () => {
    const { fields, doc } = page();
    run(donationPrefillScript(2500, false), doc);
    expect(fields.custom_amount.value).toBe('25.00');
    expect(fields.custom_amount.attrs.step).toBe('0.5');
    expect(fields.payment_interval.value).toBe('0');
  });
  it('ohne Betrag bleibt das Betragsfeld leer', () => {
    const { fields, doc } = page();
    run(donationPrefillScript(null, false), doc);
    expect(fields.custom_amount.value).toBe('');
  });
  it('fehlen die Felder, passiert nichts', () => {
    expect(() => run(donationPrefillScript(199, true), { getElementById: () => null })).not.toThrow();
  });
});

describe('Übersetzungen', () => {
  it.each([
    'App unterstützen', 'Die App bleibt kostenlos', 'Mit {0} im Monat unterstützen', 'Der Mindestbetrag ist 1,99 € im Monat.',
    'Wenn du magst, unterstütze die App freiwillig mit einem kleinen Betrag im Monat, zum Beispiel 1,99 €. Wir freuen uns über jeden Beitrag, auch über einen kleinen.',
    'Statistik der Verwaltung', 'Ohne Namen melden', 'Mit meinem Namen melden', 'Nicht melden', 'Unterstützer', 'Aktive Unterstützer', 'Unterstützer eintragen',
    'Die App ist kostenlos. Magst du sie freiwillig unterstützen?', 'Freiwillig, ab 1,99 € im Monat. Die App bleibt kostenlos.',
  ])('%s gibt es auf Türkisch und Arabisch', (k) => {
    expect(TR[k]).toBeTruthy();
    expect(AR[k]).toBeTruthy();
  });
});
