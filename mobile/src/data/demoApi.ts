import { Api, ApiError } from './api';
import { canSee } from '../domain/rules';
import { localPrayerTimes, localSpecialDays } from './localCalc';
import { berlinToIso, berlinParts, dayKey } from '../domain/time';
import { richFromInput } from '../domain/rich';
import { demoImageUrl } from './demoImages';
import { challengeInputError, challengeView, entryError, StoredChallenge, StoredEntry } from '../domain/challenges';
import { addDays, buildSupportReport, PledgeRow, supporterInputError, supportAmountError } from '../domain/support';
import { isPollClosed, pollInputError, pollView, StoredPoll, StoredVote, voteError } from '../domain/polls';
import { ChallengeInput, Campaign, Donation, EMPTY_RICH, ErrorEntry, Info, Member, MemberStatus, PollInput, Post, Profile, Session, UsageReport, UserRole } from '../domain/types';

/**
 * Demo-Modus (README, Abschnitt 7): Beispieldaten im Speicher, ohne Server. Gleiche Regeln wie das Backend
 * (Sichtbarkeit, Freischaltung), aber nichts bleibt nach dem Beenden der App erhalten.
 */
type DemoUser = Profile & { password: string; createdAt: string };

export const DEMO_ACCOUNTS = [
  { email: 'mitglied@demo.test', password: 'demo1234', label: 'Aktives Mitglied' },
  { email: 'neu@demo.test', password: 'demo1234', label: 'Neu registriert (wartet)' },
  { email: 'admin@demo.test', password: 'demo1234', label: 'Verwaltung' },
] as const;

export function createDemoApi(getToken: () => string | null, now: () => number = Date.now): Api {
  let seq = 100;
  const id = () => `demo-${++seq}`;
  const iso = (offsetMin: number) => new Date(now() + offsetMin * 60_000).toISOString();

  const users: DemoUser[] = [
    { id: 'u-member', email: 'mitglied@demo.test', displayName: 'Ahmet Kaya', role: 'member', status: 'active', password: 'demo1234', createdAt: iso(-90_000) },
    { id: 'u-new', email: 'neu@demo.test', displayName: 'Selin Demir', role: 'member', status: 'pending', password: 'demo1234', createdAt: iso(-3000) },
    { id: 'u-admin', email: 'admin@demo.test', displayName: 'Verwaltung', role: 'admin', status: 'active', password: 'demo1234', createdAt: iso(-200_000) },
  ];

  const p = berlinParts(now());
  const nextSaturday = (() => {
    const add = (6 - p.weekday + 7) % 7 || 7;
    const d = new Date(Date.UTC(p.year, p.month0, p.day + add));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
  })();
  const at = (off: number, h: number, min: number) => {
    const d = new Date(Date.UTC(nextSaturday.y, nextSaturday.m, nextSaturday.d + off));
    return berlinToIso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, min);
  };
  const base = { startsAt: null, endsAt: null, place: null, category: null, version: 1, reactionCount: 0, reacted: false, rich: EMPTY_RICH } as const;
  const posts: Post[] = [
    { ...base, id: 'p7', kind: 'news', title: 'Buch des Monats: Die Gärten der Tugendhaften', body: 'Eine Hadith-Sammlung für jeden Tag, kurz erklärt. Ideal für den Familienabend.', visibility: 'public', publishedAt: iso(-45), category: 'Buchempfehlung',
      rich: { ...EMPTY_RICH, imageId: 'demo-buch', links: [{ title: 'Ausleihen in der Gemeindebibliothek', url: 'https://www.dmzberlin.de/' }],
        details: '## Warum dieses Buch?\n\nImam an-Nawawi hat in **Riyad as-Salihin** Hadithe zu fast allen Fragen des Alltags gesammelt: Aufrichtigkeit, Geduld, Umgang mit Eltern und Nachbarn. Jedes Kapitel ist kurz und lässt sich gut an einem Abend lesen.\n\n## So lesen wir es gemeinsam\n\n- jede Woche **ein Kapitel**, freitags nach dem Ischa-Gebet\n- Fragen sammeln wir in der Gemeinde, der Imam beantwortet sie im nächsten Unterricht\n- für Kinder gibt es eine vereinfachte Ausgabe am Büchertisch\n\n> „Die Taten werden nur nach den Absichten beurteilt.“ (Buchari und Muslim)\n\nDas Buch steht in mehreren Sprachen in unserer **Gemeindebibliothek** und kann für zwei Wochen ausgeliehen werden.' } },
    { ...base, id: 'p8', kind: 'news', title: 'Videotipp: Trost durch Geduld und Weisheit', body: 'Ein kurzer Vortrag von Dr. Omar Suleiman (Englisch, rund 14 Minuten) über Sabr und Hikma in schweren Zeiten.', visibility: 'public', publishedAt: iso(-90), category: 'Video',
      // Video belegt über die Seite des Yaqeen Institute (yaqeeninstitute.org/watch/lecture/finding-solace-through-patience-and-wisdom-dr-omar-suleiman), dort als youtu.be/cEcONxUVC14 verlinkt.
      rich: { ...EMPTY_RICH, youtubeId: 'cEcONxUVC14', links: [{ title: 'Vortrag beim Yaqeen Institute (mit Abschrift)', url: 'https://yaqeeninstitute.org/watch/lecture/finding-solace-through-patience-and-wisdom-dr-omar-suleiman' }],
        details: '## Worum geht es?\n\nDr. Omar Suleiman (Yaqeen Institute) spricht darüber, wie Geduld (**Sabr**) und Weisheit (**Hikma**) Gläubigen helfen, wenn schlimme Nachrichten und Leid uns überfordern:\n\n- Geduld ist eine der weitesten Gaben, die Allah einem Menschen schenkt\n- Weisheit bewahrt davor, aus dem Bauch heraus zu handeln: im Herzen, im Denken, mit der Zunge und im Tun\n- Vertrauen auf Allahs Plan und auf das Jenseits gibt Halt, statt zu verzweifeln oder sich zu verschließen\n\n> „Wahrlich, Allah ist mit den Geduldigen.“ (2:153)\n\nDer Vortrag ist auf Englisch. Das Video öffnet sich in der YouTube-App; die Abschrift steht auf der Seite des Yaqeen Institute.' } },
    { ...base, id: 'p9', kind: 'news', title: 'So sehen die neuen Gebetsteppiche aus', body: 'Das Muster ist ausgewählt. Fehlt nur noch ein kleiner Teil der Spenden.', visibility: 'public', publishedAt: iso(-200), category: 'Gemeinde',
      rich: { ...EMPTY_RICH, imageId: 'demo-teppich',
        details: '## Die Auswahl\n\nNach vielen Rückmeldungen aus der Gemeinde haben wir uns für dieses Muster entschieden. Die Teppiche sind **pflegeleicht, rutschfest** und haben eine dezente Reihenmarkierung, damit die Reihen gerade bleiben.\n\n![Entwurf für den Gebetsraum](dmzimg:demo-teppich)\n\n## Wann wird verlegt?\n\n- sobald das Ziel erreicht ist, bestellen wir\n- das Verlegen dauert ein Wochenende; das Gebet findet dann im Gemeindesaal statt\n\nBis zum Ziel fehlen nur noch wenige hundert Euro. Möge Allah es allen vergelten, die helfen.' } },
    { ...base, id: 'p1', kind: 'event', title: 'Winter-Basar für die neue Küche', body: '13–18 Uhr im Gemeindesaal. Selbstgemachtes Essen, Kinderecke und Tee. Der Erlös geht an die Küchen-Spendenaktion.', visibility: 'public', publishedAt: iso(-120), startsAt: at(0, 13, 0), endsAt: at(0, 18, 0), place: 'Gemeindesaal', category: 'Gemeinde', reactionCount: 57,
      rich: { ...EMPTY_RICH, imageId: 'demo-basar', links: [{ title: 'Helferliste: Kuchen oder Suppe mitbringen', url: 'https://www.dmzberlin.de/' }],
        details: '## Programm\n\n- **13:00** Eröffnung mit Tee und Gebäck\n- **14:00** Kinderecke mit Basteln und Geschichten\n- **15:30** Versteigerung zugunsten der neuen Küche\n- **17:00** Gemeinsames Asr-Gebet, danach Suppe für alle\n\n## Mitmachen\n\nWer einen Kuchen, eine Suppe oder einen Stand beisteuern möchte, trägt sich bitte in die Helferliste ein. **Jeder Euro geht an die neue Gemeindeküche.**\n\n> Bringt Freunde und Nachbarn mit, alle sind herzlich willkommen.' } },
    { ...base, id: 'p2', kind: 'family', title: 'Wir gratulieren Yusuf & Elif zur Hochzeit', body: 'Möge Allah ihre Ehe segnen und mit Liebe und Barmherzigkeit erfüllen.', visibility: 'public', publishedAt: iso(-300), category: 'Hochzeit', reactionCount: 104 },
    { ...base, id: 'p3', kind: 'event', title: 'Gemeindereise 2027: Infoabend', body: 'Alle Informationen zur Reise für aktive Mitglieder.', visibility: 'members', publishedAt: iso(-400), startsAt: at(3, 19, 0), endsAt: at(3, 20, 30), place: 'Gemeindesaal', category: 'Gemeindereise', reactionCount: 12 },
    { ...base, id: 'p4', kind: 'family', title: 'Willkommen, kleine Meryem!', body: 'Familie Kaya freut sich über die Geburt ihrer Tochter. Möge Allah sie zu einem gesegneten Menschen heranwachsen lassen.', visibility: 'public', publishedAt: iso(-1300), category: 'Geburt', reactionCount: 76 },
    { ...base, id: 'p5', kind: 'event', title: 'Koranunterricht für Kinder', body: '', visibility: 'members', publishedAt: iso(-1500), startsAt: at(1, 10, 0), endsAt: at(1, 12, 0), place: 'Raum 2', category: 'Unterricht' },
    { ...base, id: 'p6', kind: 'condolence', title: 'Unser Gemeindemitglied Mehmet Demir ist verstorben.', body: 'Totengebet (Dschanaza): nach dem Zuhr-Gebet\nOrt: Gemeinde-Moschee, danach Beisetzung', visibility: 'public', publishedAt: iso(-2000), reactionCount: 41 },
  ];
  // Umfragen mit Stimmen anderer (erfundener) Mitglieder, damit das Ergebnis etwas zeigt.
  const polls: StoredPoll[] = [
    { id: 'poll1', question: 'Welcher Abend passt euch für den Tafsir-Kreis?', description: 'Ab Januar treffen wir uns einmal pro Woche nach dem Ischa-Gebet. Mehrere Antworten sind möglich.', visibility: 'members', multipleChoice: true, showResults: true,
      closesAt: iso(10 * 1440), closedManually: false, publishedAt: iso(-30), version: 1,
      options: [{ id: 'po1', text: 'Montag' }, { id: 'po2', text: 'Mittwoch' }, { id: 'po3', text: 'Donnerstag' }, { id: 'po4', text: 'Samstag' }] },
    { id: 'poll2', question: 'Welches Thema wünscht ihr euch für den nächsten Freitagsvortrag?', description: null, visibility: 'public', multipleChoice: false, showResults: true,
      closesAt: null, closedManually: false, publishedAt: iso(-150), version: 1,
      options: [{ id: 'po5', text: 'Geduld in schweren Zeiten' }, { id: 'po6', text: 'Rechte der Nachbarn' }, { id: 'po7', text: 'Die Prophetengeschichten für Kinder' }] },
  ];
  const votes: StoredVote[] = [
    ...['x1', 'x2', 'x3', 'x4', 'x5'].map((u) => ({ pollId: 'poll1', optionId: 'po2', userId: u })),
    ...['x1', 'x3', 'x6'].map((u) => ({ pollId: 'poll1', optionId: 'po3', userId: u })),
    { pollId: 'poll1', optionId: 'po1', userId: 'x7' },
    ...['x1', 'x2', 'x3', 'x4'].map((u) => ({ pollId: 'poll2', optionId: 'po5', userId: u })),
    ...['x5', 'x6', 'x7', 'x8', 'x9', 'x10'].map((u) => ({ pollId: 'poll2', optionId: 'po6', userId: u })),
    ...['x11', 'x12'].map((u) => ({ pollId: 'poll2', optionId: 'po7', userId: u })),
  ];
  const pollViewer = () => { const v = viewer(); const active = v?.status === 'active'; return { id: active ? v!.id : null, active, staff: active && (v!.role === 'admin' || v!.role === 'editor') }; };
  const visiblePolls = () => polls.filter((x) => !x.draft && canSee(x.visibility, viewer()));
  const applyPoll = (poll: StoredPoll, i: PollInput) => {
    const err = pollInputError(i);
    if (err) throw new ApiError(err, 400);
    const options = i.options.map((o) => ({ id: o.id, text: o.text.trim() })).filter((o) => o.text);
    if (options.some((o) => o.id && !poll.options.some((x) => x.id === o.id))) throw new ApiError('Eine Antwort gehört nicht zu dieser Umfrage. Bitte neu laden.', 400);
    const keep = new Set(options.map((o) => o.id).filter(Boolean));
    for (let k = votes.length - 1; k >= 0; k--) if (votes[k].pollId === poll.id && !keep.has(votes[k].optionId)) votes.splice(k, 1);
    if (poll.multipleChoice && !i.multipleChoice) {
      const counts = new Map<string, number>();
      votes.filter((v) => v.pollId === poll.id).forEach((v) => counts.set(v.userId, (counts.get(v.userId) ?? 0) + 1));
      for (let k = votes.length - 1; k >= 0; k--) if (votes[k].pollId === poll.id && (counts.get(votes[k].userId) ?? 0) > 1) votes.splice(k, 1);
    }
    Object.assign(poll, { question: i.question.trim(), description: i.description?.trim() || null, visibility: i.visibility, multipleChoice: i.multipleChoice, showResults: i.showResults,
      closesAt: i.closesAt, closedManually: i.closed, options: options.map((o) => ({ id: o.id ?? id(), text: o.text })) });
  };
  // Gemeinde-Challenges mit Einträgen anderer (erfundener) Mitglieder; eine läuft, eine ist kurz vor dem Ziel.
  const challenges: StoredChallenge[] = [
    { id: 'ch1', title: 'Gemeinsam 1.000 Seiten Koran', description: 'Jede gelesene Seite zählt. Trag ein, wie viele Seiten du gelesen hast, so oft du magst.', unit: 'Seiten', goal: 1000,
      startsAt: iso(-6 * 1440), endsAt: iso(15 * 1440), visibility: 'public', counter: false, notifyOnGoal: true, goalReachedAt: null, draft: false, publishedAt: iso(-6 * 1440), version: 1 },
    { id: 'ch2', title: 'Gemeinsam 10.000 Dhikr', description: 'SubhanAllah, Alhamdulillah, Allahu akbar: zähle mit dem Tippzähler und trag ein.', unit: 'Dhikr', goal: 10000,
      startsAt: iso(-10 * 1440), endsAt: iso(4 * 1440), visibility: 'members', counter: true, notifyOnGoal: true, goalReachedAt: null, draft: false, publishedAt: iso(-10 * 1440), version: 1 },
  ];
  const entries: StoredEntry[] = [
    ...Array.from({ length: 23 }, (_, k) => ({ id: `ce${k}`, challengeId: 'ch1', userId: `x${k % 17}`, amount: [5, 10, 20, 30, 40][k % 5], at: iso(-(k + 1) * 300) })),
    ...Array.from({ length: 31 }, (_, k) => ({ id: `cd${k}`, challengeId: 'ch2', userId: `x${k % 21}`, amount: [100, 300, 33, 500][k % 4], at: iso(-(k + 1) * 200) })),
  ];
  const challengeViewer = () => { const v = viewer(); const active = v?.status === 'active'; return { id: active ? v!.id : null, active }; };
  const visibleChallenges = () => challenges.filter((c) => !c.draft && canSee(c.visibility, viewer()));
  const runningChallenge = (cid: string) => {
    const v = challengeViewer();
    if (!v.id) throw new ApiError('Mitmachen können nur angemeldete, aktive Mitglieder.', 403);
    const c = visibleChallenges().find((x) => x.id === cid);
    if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
    const state = challengeView(c, [], v, now()).state;
    if (state !== 'running') throw new ApiError(state === 'upcoming' ? 'Die Challenge hat noch nicht begonnen.' : 'Die Challenge ist beendet.', 409);
    return { c, v };
  };
  /** Wie im Backend: Ziel einmal als erreicht markieren. */
  const markGoal = (c: StoredChallenge) => {
    if (c.goalReachedAt) return;
    if (entries.filter((e) => e.challengeId === c.id).reduce((n, e) => n + e.amount, 0) >= c.goal) c.goalReachedAt = iso(0);
  };
  const applyChallenge = (c: StoredChallenge, i: ChallengeInput, isNew: boolean) => {
    const err = challengeInputError(i, now());
    if (err) throw new ApiError(err, 400);
    Object.assign(c, { title: i.title.trim(), description: i.description?.trim() || null, unit: i.unit.trim(), goal: i.goal, startsAt: i.startsAt ?? (isNew ? iso(0) : c.startsAt),
      endsAt: i.endsAt, visibility: i.visibility, counter: i.counter, notifyOnGoal: i.notifyOnGoal });
  };
  const reacted = new Set<string>();
  const errorLog: ErrorEntry[] = [];
  /**
   * Nutzungsstatistik im Demo-Modus: Beispielzahlen für 24 Monate rückwärts, dazu alles, was die App in dieser Sitzung zählt
   * (laufender Monat). Monate wie im Backend in Berliner Zeit.
   */
  const monthKey = (back: number) => { const d = new Date(Date.UTC(p.year, p.month0 - back, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  const usage = new Map<string, Record<string, number>>();
  const seedBase: Record<string, number> = { appOpen: 620, pushOpen: 85, widgetOpen: 40, postView: 410, campaignView: 120, linkOpen: 64, videoOpen: 38, donateView: 150,
    donateOpen: 46, donateDone: 9, ibanCopy: 14, supportView: 70, supportOpen: 18, supportDone: 6, quranOpen: 230, quranPage: 1900, duaView: 175, readView: 260, prayerView: 540, calendarView: 130, pollVote: 22, challengeEntry: 48, reaction: 95 };
  for (let back = 0; back < 24; back++) {
    // Leicht wachsend und im Ramadan-Monat (hier: vor 9 Monaten) deutlich höher; der laufende Monat nur bis heute.
    const f = back === 0 ? p.day / 31 : (1 - back * 0.03) * (back === 9 ? 1.8 : 1);
    usage.set(monthKey(back), Object.fromEntries(Object.entries(seedBase).map(([k, v]) => [k, Math.max(0, Math.round(v * f))])));
  }
  const usageTop: UsageReport['top'] = [
    { id: 'p1', kind: 'post', title: 'Winter-Basar für die neue Küche', views: 182, opens: 31 },
    { id: 'c1', kind: 'campaign', title: 'Neue Gemeindeküche', views: 96, opens: 4 },
    { id: 'p8', kind: 'post', title: 'Videotipp: Trost durch Geduld und Weisheit', views: 88, opens: 52 },
    { id: 'p7', kind: 'post', title: 'Buch des Monats: Die Gärten der Tugendhaften', views: 61, opens: 9 },
  ];
  /** Wie im Backend: Stand und Anzahl pflegt die Redaktion in der Aktion (`reported*`), Einzelspenden kommen hinzu. */
  type DemoCampaign = Omit<Campaign, 'raisedCents' | 'donorCount' | 'raisedUpdatedAt'> & { reportedCents: number; reportedCount: number; reportedAt: string | null };
  const cbase = { publishedAt: iso(-3000), rich: EMPTY_RICH } as const;
  const campaigns: DemoCampaign[] = [
    { ...cbase, id: 'c1', title: 'Neue Gemeindeküche', description: 'Für Gemeindefeste, Kochabende und das Fastenbrechen im Ramadan.', goalCents: 2_000_000, endsAt: iso(26 * 1440), active: true, version: 1, reportedCents: 1_245_000, reportedCount: 37, reportedAt: iso(-4 * 1440),
      rich: { ...EMPTY_RICH, imageId: 'demo-kueche', links: [{ title: 'Mehr über die Gemeinde', url: 'https://www.dmzberlin.de/' }],
        details: '## Wofür wir sammeln\n\nUnsere Gemeinde wächst, aber die Küche ist für Feste und Kochabende längst zu klein. Im Ramadan kochen Ehrenamtliche jeden Abend für über hundert Menschen, auf zwei Herdplatten.\n\nMit der neuen Küche möchten wir:\n\n- **gemeinsam kochen** und Gäste bewirten,\n- Kinder und Jugendliche in **Kochkursen** einbinden,\n- im Ramadan das **Fastenbrechen** für alle anbieten.\n\n## Was es kostet\n\n- Herd, Ofen und Abzug: 9.000 €\n- Arbeitsflächen und Spüle: 6.500 €\n- Kühlschrank und Geschirr: 4.500 €\n\n> „Das Gleichnis derer, die ihr Vermögen auf Allahs Weg ausgeben, ist das eines Saatkorns, das sieben Ähren wachsen lässt.“ (2:261)\n\nJede Spende hilft, auch kleine Beträge. Spenden an die Gemeinde sind steuerlich absetzbar.' } },
    { ...cbase, id: 'c2', title: 'Eigene Räumlichkeiten', description: 'Dauerhafte Räume für Unterricht, Gebet und Begegnung.', goalCents: 15_000_000, endsAt: null, active: true, version: 1, reportedCents: 4_830_000, reportedCount: 112, reportedAt: iso(-9 * 1440),
      rich: { ...EMPTY_RICH, imageId: 'demo-raeume',
        details: '## Ein Zuhause für die Gemeinde\n\nSeit Jahren sind wir zur Miete und müssen immer wieder umziehen. Eigene Räume geben Sicherheit: für den Unterricht der Kinder, für Gebet und Begegnung.\n\n- großer Gebetsraum für Männer und Frauen\n- Unterrichtsräume für Koran- und Sprachkurse\n- Gemeindesaal für Feste und Trauerfeiern\n\nDas ist ein langer Weg. Wer regelmäßig einen kleinen Betrag gibt, hilft besonders.' } },
    { ...cbase, id: 'c3', title: 'Neue Gebetsteppiche', description: 'Rutschfest, pflegeleicht und mit Reihenmarkierung.', goalCents: 500_000, endsAt: iso(9 * 1440), active: true, version: 1, reportedCents: 440_000, reportedCount: 58, reportedAt: iso(-3 * 1440),
      rich: { ...EMPTY_RICH, imageId: 'demo-teppich', details: 'Der alte Teppich ist nach vielen Jahren abgenutzt. Die neuen Teppiche haben eine dezente Reihenmarkierung, damit die Reihen beim Gebet gerade bleiben.' } },
  ];
  const donations: Donation[] = [];
  const withTotals = ({ reportedCents, reportedCount, reportedAt, ...c }: DemoCampaign): Campaign => {
    const own = donations.filter((d) => d.campaignId === c.id);
    const last = [reportedAt, ...own.map((d) => d.donatedAt)].filter((x): x is string => !!x).sort().pop() ?? null;
    return { ...c, raisedCents: reportedCents + own.reduce((n, d) => n + d.amountCents, 0), donorCount: reportedCount + own.length, raisedUpdatedAt: last };
  };
  /** Prüft und übernimmt den gemeldeten Stand; leer lässt ihn unverändert (wie das Backend). */
  const applyReported = (c: DemoCampaign, i: { raisedCents?: number | null; donorCount?: number | null }) => {
    if (i.raisedCents != null && (!Number.isInteger(i.raisedCents) || i.raisedCents < 0)) throw new ApiError('Bitte bei „Bisher gesammelt“ einen Betrag ab 0 € eingeben.', 400);
    if (i.donorCount != null && (!Number.isInteger(i.donorCount) || i.donorCount < 0)) throw new ApiError('Bitte bei „Anzahl Spenden“ eine Zahl ab 0 eingeben.', 400);
    const changed = (i.raisedCents != null && i.raisedCents !== c.reportedCents) || (i.donorCount != null && i.donorCount !== c.reportedCount);
    if (i.raisedCents != null) c.reportedCents = i.raisedCents;
    if (i.donorCount != null) c.reportedCount = i.donorCount;
    if (changed) c.reportedAt = iso(0);
  };

  // Freiwillige App-Unterstützung (README, Abschnitt 21): Beispielmeldungen über ein Jahr, langsam wachsend.
  const todayKey0 = dayKey(new Date(now()).toISOString());
  const pledges: (PledgeRow & { userId: string | null })[] = [];
  const amounts = [199, 199, 300, 500, 199, 1000, 250, 199, 500, 400, 199, 700, 199, 300, 2000, 199, 500, 199];
  amounts.forEach((a, k) => {
    const started = addDays(todayKey0, -(360 - k * 19));
    const ended = k % 6 === 2 ? addDays(started, 75) : null;
    pledges.push({ id: `pledge-${k}`, source: 'app', amountCents: a, via: k % 4 === 1 ? 'standingOrder' : 'webform', startedOn: started, endedOn: ended && ended <= todayKey0 ? ended : null, userName: null, label: null, userId: k === 5 ? 'u-member' : null });
  });
  pledges.push({ id: 'pledge-admin-1', source: 'admin', amountCents: 1000, via: 'standingOrder', startedOn: addDays(todayKey0, -200), endedOn: null, userName: null, label: 'Familie Y. (Dauerauftrag)', userId: null });
  const pledgeRows = (): PledgeRow[] => pledges.map(({ userId, ...r }) => ({ ...r, userName: userId ? users.find((u) => u.id === userId)?.displayName ?? null : null }));
  const requireCash = () => {
    const v = viewer();
    if (!v) throw new ApiError('Bitte melde dich an.', 401);
    if (!(v.status === 'active' && (v.role === 'admin' || v.role === 'treasurer'))) throw new ApiError('Dafür fehlt die Berechtigung.', 403);
    return v;
  };

  const viewer = (): Profile | null => {
    const token = getToken();
    const u = users.find((x) => `demo-token-${x.id}` === token);
    return u ? strip(u) : null;
  };
  const strip = ({ password: _p, createdAt: _c, ...profile }: DemoUser): Profile => profile;
  const requireAdmin = () => {
    const v = viewer();
    if (!v) throw new ApiError('Bitte melde dich an.', 401);
    if (!(v.role === 'admin' && v.status === 'active')) throw new ApiError('Dafür fehlt die Berechtigung.', 403);
    return v;
  };
  const visible = () => { const v = viewer(); return posts.filter((x) => !x.draft && canSee(x.visibility, v)).map((x) => ({ ...x, reacted: reacted.has(x.id) })); };
  const session = (u: DemoUser): Session => ({ token: `demo-token-${u.id}`, profile: strip(u) });
  const stale = () => new ApiError('Der Eintrag wurde inzwischen geändert. Bitte neu laden.', 409);

  const info: Info = { name: 'DMZ Gemeinde', iban: 'DE00 0000 0000 0000 0000 00', accountHolder: 'DMZ (Beispiel)', purpose: 'Spende Gemeinde', paypalUrl: null, address: null, contact: null };
  return {
    posts: async () => visible().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    events: async (from, to) => visible().filter((x) => x.kind === 'event' && x.startsAt && x.startsAt >= from && x.startsAt < to).sort((a, b) => a.startsAt!.localeCompare(b.startsAt!)),
    toggleReaction: async (pid) => {
      // Wie im Backend: ohne Anmeldung möglich, aber nur bei Beiträgen, die der Betrachter sehen darf.
      const v = viewer();
      const post = posts.find((x) => x.id === pid);
      if (!post || post.draft || !canSee(post.visibility, v)) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
      if (reacted.delete(pid)) post.reactionCount--; else { reacted.add(pid); post.reactionCount++; }
      return { reacted: reacted.has(pid), count: post.reactionCount };
    },
    campaigns: async () => campaigns.filter((c) => c.active && !c.draft).map(withTotals),
    post: async (pid) => { const x = visible().find((p) => p.id === pid); if (!x) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404); return x; },
    campaign: async (cid) => { const c = campaigns.find((x) => x.id === cid && x.active && !x.draft); if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404); return withTotals(c); },
    polls: async () => visiblePolls().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map((x) => pollView(x, votes, pollViewer(), now())),
    poll: async (pid) => { const x = visiblePolls().find((p) => p.id === pid); if (!x) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404); return pollView(x, votes, pollViewer(), now()); },
    vote: async (pid, optionIds) => {
      const v = pollViewer();
      if (!v.id) throw new ApiError('Abstimmen können nur angemeldete, aktive Mitglieder.', 403);
      const poll = visiblePolls().find((p) => p.id === pid);
      if (!poll) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
      if (isPollClosed(poll, now())) throw new ApiError('Die Umfrage ist beendet.', 409);
      const chosen = Array.from(new Set(optionIds));
      const err = voteError(poll, chosen);
      if (err) throw new ApiError(err, 400);
      for (let k = votes.length - 1; k >= 0; k--) if (votes[k].pollId === pid && votes[k].userId === v.id) votes.splice(k, 1);
      chosen.forEach((o) => votes.push({ pollId: pid, optionId: o, userId: v.id! }));
      return pollView(poll, votes, v, now());
    },
    challenges: async () => visibleChallenges().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map((c) => challengeView(c, entries, challengeViewer(), now())),
    challenge: async (cid) => { const c = visibleChallenges().find((x) => x.id === cid); if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404); return challengeView(c, entries, challengeViewer(), now()); },
    addEntry: async (cid, amount) => {
      const { c, v } = runningChallenge(cid);
      const err = entryError(amount); if (err) throw new ApiError(err, 400);
      entries.push({ id: id(), challengeId: cid, userId: v.id!, amount, at: new Date(now() + entries.length).toISOString() });
      markGoal(c);
      return challengeView(c, entries, v, now());
    },
    updateEntry: async (cid, eid, amount) => {
      const { c, v } = runningChallenge(cid);
      const e = entries.find((x) => x.id === eid && x.challengeId === cid && x.userId === v.id);
      if (!e) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
      const err = entryError(amount); if (err) throw new ApiError(err, 400);
      e.amount = amount; markGoal(c);
      return challengeView(c, entries, v, now());
    },
    deleteEntry: async (cid, eid) => {
      const { c, v } = runningChallenge(cid);
      const ix = entries.findIndex((x) => x.id === eid && x.challengeId === cid && x.userId === v.id);
      if (ix < 0) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
      entries.splice(ix, 1);
      return challengeView(c, entries, v, now());
    },
    imageUrl: demoImageUrl,
    reportSupport: async (pid, amountCents, via, share) => {
      const err = supportAmountError(amountCents); if (err) throw new ApiError(err, 400);
      const today = dayKey(new Date(now()).toISOString());
      const v = share ? viewer() : null;
      const row = pledges.find((x) => x.id === pid);
      if (row && row.source !== 'app') throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
      if (!row) pledges.push({ id: pid, source: 'app', amountCents, via, startedOn: today, endedOn: null, userName: null, label: null, userId: v?.id ?? null });
      else { if (row.endedOn) { row.endedOn = null; row.startedOn = today; } row.amountCents = amountCents; row.via = via; row.userId = v?.id ?? null; }
    },
    endSupport: async (pid) => { const row = pledges.find((x) => x.id === pid && x.source === 'app' && !x.endedOn); if (row) row.endedOn = dayKey(new Date(now()).toISOString()); },
    sendUsage: async (items) => {
      const cur = usage.get(monthKey(0)) ?? {};
      usage.set(monthKey(0), cur);
      for (const it of items) cur[it.name] = (cur[it.name] ?? 0) + it.count;
    },
    reportError: async (message, detail, screen) => { errorLog.unshift({ id: id(), at: iso(0), source: 'app', message, detail: detail ?? null, where: screen ?? null }); },
    prayerTimes: async (d, at) => localPrayerTimes(d || dayKey(new Date(now()).toISOString()), at),
    info: async () => info,
    specialDays: localSpecialDays,
    login: async (email, password) => {
      const u = users.find((x) => x.email === email.trim().toLowerCase());
      if (!u || u.password !== password) throw new ApiError('E-Mail oder Passwort stimmt nicht.', 401);
      if (u.status === 'blocked') throw new ApiError('Dieses Konto ist gesperrt.', 403);
      return session(u);
    },
    register: async (email, displayName, password) => {
      const e = email.trim().toLowerCase();
      if (users.some((x) => x.email === e)) throw new ApiError('Diese E-Mail-Adresse ist schon registriert.', 409);
      const u: DemoUser = { id: id(), email: e, displayName: displayName.trim(), role: 'member', status: 'pending', password, createdAt: iso(0) };
      users.push(u);
      return session(u);
    },
    me: async () => { const v = viewer(); if (!v) throw new ApiError('Bitte melde dich an.', 401); return users.map(strip).find((x) => x.id === v.id)!; },
    registerDevice: async () => undefined,
    admin: {
      summary: async () => { requireAdmin(); return { members: users.filter((u) => u.status === 'active').length, pending: users.filter((u) => u.status === 'pending').length, posts: posts.filter((x) => !x.draft).length, campaigns: campaigns.filter((c) => c.active && !c.draft).length }; },
      posts: async () => { requireAdmin(); return [...posts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)); },
      createPost: async (i) => { requireAdmin(); const post: Post = { ...base, id: id(), draft: !!i.draft, kind: i.kind, title: i.title, body: i.body, visibility: i.visibility, publishedAt: iso(0), startsAt: i.kind === 'event' ? i.startsAt : null, endsAt: i.kind === 'event' ? i.endsAt : null, place: i.place, category: i.category, rich: richFromInput(i.rich) }; posts.unshift(post); return post; },
      updatePost: async (pid, i) => {
        requireAdmin(); const post = posts.find((x) => x.id === pid);
        if (!post) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (i.version !== post.version) throw stale();
        // Entwurf veröffentlichen: neues Veröffentlichungsdatum (wie das Backend).
        if (post.draft && !i.draft) post.publishedAt = iso(0);
        Object.assign(post, { draft: !!i.draft, kind: i.kind, title: i.title, body: i.body, visibility: i.visibility, place: i.place, category: i.category, startsAt: i.kind === 'event' ? i.startsAt : null, endsAt: i.kind === 'event' ? i.endsAt : null, rich: richFromInput(i.rich), version: post.version + 1 });
        return post;
      },
      republishPost: async (pid) => {
        requireAdmin(); const post = posts.find((x) => x.id === pid);
        if (!post) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (post.draft) throw new ApiError('Ein Entwurf ist noch nicht veröffentlicht.', 409);
        post.publishedAt = iso(0); post.version++; return post;
      },
      republishCampaign: async (cid) => {
        requireAdmin(); const c = campaigns.find((x) => x.id === cid);
        if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (c.draft) throw new ApiError('Ein Entwurf ist noch nicht veröffentlicht.', 409);
        c.publishedAt = iso(0); c.version++; return withTotals(c);
      },
      uploadImage: async () => { throw new ApiError('Bilder lassen sich nur mit einem Server hochladen.', 400); },
      polls: async () => { requireAdmin(); return [...polls].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map((x) => pollView(x, votes, pollViewer(), now(), true)); },
      createPoll: async (i) => {
        requireAdmin();
        const poll: StoredPoll = { id: id(), question: '', description: null, visibility: 'public', multipleChoice: false, showResults: true, closesAt: null, closedManually: false, publishedAt: iso(0), version: 1, options: [], draft: !!i.draft };
        applyPoll(poll, { ...i, options: i.options.map((o) => ({ ...o, id: null })) }); polls.unshift(poll);
        return pollView(poll, votes, pollViewer(), now(), true);
      },
      updatePoll: async (pid, i) => {
        requireAdmin(); const poll = polls.find((x) => x.id === pid);
        if (!poll) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (i.version !== poll.version) throw stale();
        if (!poll.draft && i.draft) throw new ApiError('Eine veröffentlichte Umfrage kann kein Entwurf mehr werden.', 409);
        applyPoll(poll, i);
        if (poll.draft && !i.draft) poll.publishedAt = iso(0);
        poll.draft = !!i.draft; poll.version++;
        return pollView(poll, votes, pollViewer(), now(), true);
      },
      deletePoll: async (pid) => {
        requireAdmin(); const ix = polls.findIndex((x) => x.id === pid);
        if (ix >= 0) { polls.splice(ix, 1); for (let k = votes.length - 1; k >= 0; k--) if (votes[k].pollId === pid) votes.splice(k, 1); }
      },
      challenges: async () => { requireAdmin(); return [...challenges].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map((c) => challengeView(c, entries, challengeViewer(), now())); },
      createChallenge: async (i) => {
        requireAdmin();
        const c: StoredChallenge = { id: id(), title: '', description: null, unit: '', goal: 1, startsAt: iso(0), endsAt: iso(1), visibility: 'public', counter: false, notifyOnGoal: false,
          goalReachedAt: null, draft: i.draft, publishedAt: iso(0), version: 1 };
        applyChallenge(c, i, true); challenges.unshift(c);
        return challengeView(c, entries, challengeViewer(), now());
      },
      updateChallenge: async (cid, i) => {
        requireAdmin(); const c = challenges.find((x) => x.id === cid);
        if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (i.version !== c.version) throw stale();
        if (!c.draft && i.draft) throw new ApiError('Eine veröffentlichte Challenge kann kein Entwurf mehr werden.', 409);
        applyChallenge(c, i, false);
        if (c.draft && !i.draft) c.publishedAt = iso(0);
        c.draft = i.draft;
        if (c.goalReachedAt && entries.filter((e) => e.challengeId === c.id).reduce((n, e) => n + e.amount, 0) < c.goal) c.goalReachedAt = null;
        c.version++;
        return challengeView(c, entries, challengeViewer(), now());
      },
      deleteChallenge: async (cid) => {
        requireAdmin(); const ix = challenges.findIndex((x) => x.id === cid);
        if (ix >= 0) { challenges.splice(ix, 1); for (let k = entries.length - 1; k >= 0; k--) if (entries[k].challengeId === cid) entries.splice(k, 1); }
      },
      errors: async () => { requireAdmin(); return [...errorLog]; },
      clearErrors: async () => { requireAdmin(); errorLog.length = 0; },
      usage: async (months) => {
        requireAdmin();
        const n = Math.min(24, Math.max(1, Math.round(months)));
        const list = Array.from({ length: n }, (_, k) => monthKey(n - 1 - k)).map((m) => ({ month: m, counts: Object.fromEntries(Object.entries(usage.get(m) ?? {}).filter(([, v]) => v > 0)) }));
        return { from: `${list[0].month}-01`, to: dayKey(new Date(now()).toISOString()), months: list, top: usageTop.map((t) => ({ ...t })) };
      },
      clearUsage: async () => { requireAdmin(); usage.clear(); usageTop.length = 0; },
      supportReport: async (months) => { requireCash(); return buildSupportReport(pledgeRows(), dayKey(new Date(now()).toISOString()), months); },
      addSupporter: async (i) => {
        requireCash(); const err = supporterInputError(i, dayKey(new Date(now()).toISOString())); if (err) throw new ApiError(err, 400);
        pledges.push({ id: id(), source: 'admin', amountCents: i.amountCents, via: i.via, startedOn: i.startedOn, endedOn: i.endedOn, userName: null, label: i.label.trim() || null, userId: null });
      },
      updateSupporter: async (sid, i) => {
        requireCash(); const row = pledges.find((x) => x.id === sid && x.source === 'admin');
        if (!row) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        const err = supporterInputError(i, dayKey(new Date(now()).toISOString())); if (err) throw new ApiError(err, 400);
        Object.assign(row, { amountCents: i.amountCents, via: i.via, startedOn: i.startedOn, endedOn: i.endedOn, label: i.label.trim() || null });
      },
      deleteSupporter: async (sid) => {
        requireCash(); const ix = pledges.findIndex((x) => x.id === sid && x.source === 'admin');
        if (ix < 0) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        pledges.splice(ix, 1);
      },
      deletePost: async (pid) => { requireAdmin(); const ix = posts.findIndex((x) => x.id === pid); if (ix >= 0) posts.splice(ix, 1); },
      campaigns: async () => { requireAdmin(); return campaigns.map(withTotals); },
      createCampaign: async (i) => { requireAdmin(); const c: DemoCampaign = { title: i.title, description: i.description, goalCents: i.goalCents, endsAt: i.endsAt, active: i.active, draft: !!i.draft, id: id(), version: 1, publishedAt: iso(0), rich: richFromInput(i.rich), reportedCents: 0, reportedCount: 0, reportedAt: null }; applyReported(c, i); campaigns.push(c); return withTotals(c); },
      updateCampaign: async (cid, i) => {
        requireAdmin(); const c = campaigns.find((x) => x.id === cid);
        if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (i.version !== c.version) throw stale();
        if (!c.draft && i.draft) throw new ApiError('Eine veröffentlichte Spendenaktion kann kein Entwurf mehr werden.', 409);
        applyReported(c, i);
        if (c.draft && !i.draft) c.publishedAt = iso(0);
        Object.assign(c, { draft: !!i.draft, title: i.title, description: i.description, goalCents: i.goalCents, endsAt: i.endsAt, active: i.active, rich: richFromInput(i.rich), version: c.version + 1 }); return withTotals(c);
      },
      deleteCampaign: async (cid) => { requireAdmin(); const ix = campaigns.findIndex((x) => x.id === cid); if (ix >= 0) { campaigns.splice(ix, 1); for (let k = donations.length - 1; k >= 0; k--) if (donations[k].campaignId === cid) donations.splice(k, 1); } },
      donations: async (cid) => { requireAdmin(); return donations.filter((d) => cid === undefined || d.campaignId === cid).sort((a, b) => b.donatedAt.localeCompare(a.donatedAt)); },
      addDonation: async (i) => {
        requireAdmin();
        if (!Number.isInteger(i.amountCents) || i.amountCents <= 0) throw new ApiError('Bitte einen Betrag über 0 € eingeben.', 400);
        if (i.campaignId && !campaigns.some((c) => c.id === i.campaignId)) throw new ApiError('Diese Spendenaktion gibt es nicht.', 400);
        const d: Donation = { id: id(), campaignId: i.campaignId, amountCents: i.amountCents, donatedAt: i.donatedAt ?? iso(0), note: i.note }; donations.push(d); return d;
      },
      deleteDonation: async (did) => { requireAdmin(); const ix = donations.findIndex((x) => x.id === did); if (ix >= 0) donations.splice(ix, 1); },
      members: async (status?: MemberStatus): Promise<Member[]> => { requireAdmin(); return users.filter((u) => !status || u.status === status).map((u) => ({ ...strip(u), createdAt: u.createdAt })); },
      setStatus: async (uid, status) => {
        const me = requireAdmin(); if (uid === me.id) throw new ApiError('Das eigene Konto lässt sich hier nicht ändern.', 409);
        const u = users.find((x) => x.id === uid); if (!u) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        u.status = status; return strip(u);
      },
      setRole: async (uid, role: UserRole) => {
        const me = requireAdmin(); if (uid === me.id) throw new ApiError('Das eigene Konto lässt sich hier nicht ändern.', 409);
        const u = users.find((x) => x.id === uid); if (!u) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (role === 'admin' && u.status !== 'active') throw new ApiError('Nur aktive Mitglieder können Admin werden.', 409);
        u.role = role; return strip(u);
      },
    },
  };
}
