import { Api, ApiError } from './api';
import { canSee } from '../domain/rules';
import { localPrayerTimes, localSpecialDays } from './localCalc';
import { berlinToIso, berlinParts, dayKey } from '../domain/time';
import { richFromInput } from '../domain/rich';
import { demoImageUrl } from './demoImages';
import { Campaign, Donation, EMPTY_RICH, ErrorEntry, Info, Member, MemberStatus, PrayerDay, Post, Profile, Session, UserRole } from '../domain/types';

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
    { ...base, id: 'p8', kind: 'news', title: 'Freitagsvortrag zum Nachschauen: Geduld im Alltag', body: 'Wer am Freitag nicht da sein konnte, kann den Vortrag hier ansehen.', visibility: 'public', publishedAt: iso(-90), category: 'Video',
      rich: { ...EMPTY_RICH, youtubeId: 'M7lc1UVf-VE',
        details: '## Worum geht es?\n\nGeduld (Sabr) ist mehr als Abwarten. Im Vortrag geht es um drei Seiten der Geduld:\n\n- Geduld **im Gehorsam**: dranbleiben, auch wenn es schwerfällt\n- Geduld **beim Verzicht** auf das, was uns schadet\n- Geduld **in schweren Zeiten**: Krankheit, Verlust, Sorgen\n\n> „Wahrlich, Allah ist mit den Geduldigen.“ (2:153)\n\nDas Video öffnet sich in der YouTube-App. Fragen gerne nach dem Gebet an den Imam.' } },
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
  const reacted = new Set<string>();
  const errorLog: ErrorEntry[] = [];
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
  const visible = () => { const v = viewer(); return posts.filter((x) => canSee(x.visibility, v)).map((x) => ({ ...x, reacted: reacted.has(x.id) })); };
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
      if (!post || !canSee(post.visibility, v)) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
      if (reacted.delete(pid)) post.reactionCount--; else { reacted.add(pid); post.reactionCount++; }
      return { reacted: reacted.has(pid), count: post.reactionCount };
    },
    campaigns: async () => campaigns.filter((c) => c.active).map(withTotals),
    post: async (pid) => { const x = visible().find((p) => p.id === pid); if (!x) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404); return x; },
    campaign: async (cid) => { const c = campaigns.find((x) => x.id === cid && x.active); if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404); return withTotals(c); },
    imageUrl: demoImageUrl,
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
      summary: async () => { requireAdmin(); return { members: users.filter((u) => u.status === 'active').length, pending: users.filter((u) => u.status === 'pending').length, posts: posts.length, campaigns: campaigns.filter((c) => c.active).length }; },
      posts: async () => { requireAdmin(); return [...posts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)); },
      createPost: async (i) => { requireAdmin(); const post: Post = { ...base, id: id(), kind: i.kind, title: i.title, body: i.body, visibility: i.visibility, publishedAt: iso(0), startsAt: i.kind === 'event' ? i.startsAt : null, endsAt: i.kind === 'event' ? i.endsAt : null, place: i.place, category: i.category, rich: richFromInput(i.rich) }; posts.unshift(post); return post; },
      updatePost: async (pid, i) => {
        requireAdmin(); const post = posts.find((x) => x.id === pid);
        if (!post) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (i.version !== post.version) throw stale();
        Object.assign(post, { kind: i.kind, title: i.title, body: i.body, visibility: i.visibility, place: i.place, category: i.category, startsAt: i.kind === 'event' ? i.startsAt : null, endsAt: i.kind === 'event' ? i.endsAt : null, rich: richFromInput(i.rich), version: post.version + 1 });
        return post;
      },
      republishPost: async (pid) => {
        requireAdmin(); const post = posts.find((x) => x.id === pid);
        if (!post) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        post.publishedAt = iso(0); post.version++; return post;
      },
      republishCampaign: async (cid) => {
        requireAdmin(); const c = campaigns.find((x) => x.id === cid);
        if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        c.publishedAt = iso(0); c.version++; return withTotals(c);
      },
      uploadImage: async () => { throw new ApiError('Bilder lassen sich nur mit einem Server hochladen.', 400); },
      errors: async () => { requireAdmin(); return [...errorLog]; },
      clearErrors: async () => { requireAdmin(); errorLog.length = 0; },
      deletePost: async (pid) => { requireAdmin(); const ix = posts.findIndex((x) => x.id === pid); if (ix >= 0) posts.splice(ix, 1); },
      campaigns: async () => { requireAdmin(); return campaigns.map(withTotals); },
      createCampaign: async (i) => { requireAdmin(); const c: DemoCampaign = { title: i.title, description: i.description, goalCents: i.goalCents, endsAt: i.endsAt, active: i.active, id: id(), version: 1, publishedAt: iso(0), rich: richFromInput(i.rich), reportedCents: 0, reportedCount: 0, reportedAt: null }; applyReported(c, i); campaigns.push(c); return withTotals(c); },
      updateCampaign: async (cid, i) => {
        requireAdmin(); const c = campaigns.find((x) => x.id === cid);
        if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (i.version !== c.version) throw stale();
        applyReported(c, i);
        Object.assign(c, { title: i.title, description: i.description, goalCents: i.goalCents, endsAt: i.endsAt, active: i.active, rich: richFromInput(i.rich), version: c.version + 1 }); return withTotals(c);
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
