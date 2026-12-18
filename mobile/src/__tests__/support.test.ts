import { parseSettings } from '../domain/settings';
import {
  addDays, DEFAULT_SUPPORT, donationPrefillScript, endSupport, hideHint, HINT_AFTER_DAYS, HINT_SNOOZE_DAYS, parseSupport,
  showSupportHint, startSupport, SUPPORT_MIN_CENTS, SUPPORT_TIERS, supportAmountError, withFirstSeen,
} from '../domain/support';
import { demoSupport, webFormSupport } from '../data/support';
import { donationFormUrl } from '../domain/donation';
import { usageForRoute } from '../domain/usage';
import { AR } from '../i18n/catalog.ar';
import { TR } from '../i18n/catalog.tr';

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
  it('alle Vorschläge sind gültig und aufsteigend', () => {
    expect(SUPPORT_TIERS[0]).toBe(SUPPORT_MIN_CENTS);
    for (const t of SUPPORT_TIERS) expect(supportAmountError(t)).toBeNull();
    expect([...SUPPORT_TIERS].sort((a, b) => a - b)).toEqual([...SUPPORT_TIERS]);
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
    const on = startSupport(s, 199, 'webform', '2026-12-18');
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
    const on = startSupport(withFirstSeen(DEFAULT_SUPPORT, '2026-12-01'), 499, 'standingOrder', '2026-12-18');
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
    'Die App ist kostenlos. Magst du sie freiwillig unterstützen?', 'Freiwillig, ab 1,99 € im Monat. Die App bleibt kostenlos.',
  ])('%s gibt es auf Türkisch und Arabisch', (k) => {
    expect(TR[k]).toBeTruthy();
    expect(AR[k]).toBeTruthy();
  });
});
