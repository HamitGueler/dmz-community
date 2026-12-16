import { Api, ApiError } from './api';
import { canSee } from '../domain/rules';
import { localPrayerTimes, localSpecialDays } from './localCalc';
import { berlinToIso, berlinParts, dayKey } from '../domain/time';
import { richFromInput } from '../domain/rich';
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
    { ...base, id: 'p7', kind: 'news', title: 'Buchempfehlung und Vortrag zum Nachschauen', body: 'Zwei Bücher und ein Video für die Wintermonate.', visibility: 'public', publishedAt: iso(-60), category: 'Empfehlung',
      rich: { ...EMPTY_RICH, youtubeId: 'M7lc1UVf-VE', links: [{ title: 'Zur Webseite der Gemeinde', url: 'https://www.dmzberlin.de/' }],
        details: '## Buchempfehlung für den Winter\n\nIn den langen Abenden lohnt sich ein gutes Buch. Diese Woche empfehlen wir:\n\n- **Das Leben des Propheten ﷺ**: eine verständliche Einführung für die ganze Familie\n- **Vierzig Hadithe**: kurz, klar und gut zum Auswendiglernen\n\n> Der Beste unter euch ist, wer den Koran lernt und lehrt.\n\n### Videotipp\n\nDen Vortrag vom letzten Freitag sehen Sie unten als Video. Fragen und Anregungen gerne nach dem Gebet im Gemeindesaal.' } },
    { ...base, id: 'p1', kind: 'event', title: 'Winter-Basar für die neue Küche', body: '13–18 Uhr im Gemeindesaal. Selbstgemachtes Essen, Kinderecke und Tee. Der Erlös geht an die Küchen-Spendenaktion.', visibility: 'public', publishedAt: iso(-120), startsAt: at(0, 13, 0), endsAt: at(0, 18, 0), place: 'Gemeindesaal', category: 'Gemeinde', reactionCount: 57 },
    { ...base, id: 'p2', kind: 'family', title: 'Wir gratulieren Yusuf & Elif zur Hochzeit', body: 'Möge Allah ihre Ehe segnen und mit Liebe und Barmherzigkeit erfüllen.', visibility: 'public', publishedAt: iso(-300), category: 'Hochzeit', reactionCount: 104 },
    { ...base, id: 'p3', kind: 'event', title: 'Gemeindereise 2027: Infoabend', body: 'Alle Informationen zur Reise für aktive Mitglieder.', visibility: 'members', publishedAt: iso(-400), startsAt: at(3, 19, 0), endsAt: at(3, 20, 30), place: 'Gemeindesaal', category: 'Gemeindereise', reactionCount: 12 },
    { ...base, id: 'p4', kind: 'family', title: 'Willkommen, kleine Meryem!', body: 'Familie Kaya freut sich über die Geburt ihrer Tochter. Möge Allah sie zu einem gesegneten Menschen heranwachsen lassen.', visibility: 'public', publishedAt: iso(-1300), category: 'Geburt', reactionCount: 76 },
    { ...base, id: 'p5', kind: 'event', title: 'Koranunterricht für Kinder', body: '', visibility: 'members', publishedAt: iso(-1500), startsAt: at(1, 10, 0), endsAt: at(1, 12, 0), place: 'Raum 2', category: 'Unterricht' },
    { ...base, id: 'p6', kind: 'condolence', title: 'Unser Gemeindemitglied Mehmet Demir ist verstorben.', body: 'Totengebet (Dschanaza): nach dem Zuhr-Gebet\nOrt: Gemeinde-Moschee, danach Beisetzung', visibility: 'public', publishedAt: iso(-2000), reactionCount: 41 },
  ];
  const reacted = new Set<string>();
  const errorLog: ErrorEntry[] = [];
  type DemoCampaign = Omit<Campaign, 'raisedCents' | 'donorCount'>;
  const cbase = { publishedAt: iso(-3000), rich: EMPTY_RICH } as const;
  const campaigns: DemoCampaign[] = [
    { ...cbase, rich: { ...EMPTY_RICH, links: [{ title: 'Mehr zur Gemeinde', url: 'https://www.dmzberlin.de/' }], details: '## Wofür wir spenden\n\nUnsere Gemeinde wächst, aber die Küche ist für Feste und Kochabende längst zu klein. Mit der neuen Küche möchten wir:\n\n- gemeinsam kochen und Gäste bewirten,\n- Kinder und Jugendliche in Kochkursen einbinden,\n- bei Festen und im Ramadan für viele Menschen kochen.\n\n## Wie weit sind wir?\n\nDer Balken zeigt den aktuellen Stand. Jede Spende hilft, auch kleine Beträge.\n\n> Wer für Allahs Sache spendet, gleicht einem Korn, das sieben Ähren wachsen lässt. (2:261)\n\n## Fragen?\n\nSprechen Sie uns nach dem Gebet an oder schreiben Sie uns über die Webseite.' }, id: 'c1', title: 'Neue Gemeindeküche', description: 'Für Gemeindefeste und Kochabende.', goalCents: 2_000_000, endsAt: iso(26 * 1440), active: true, version: 1 },
    { ...cbase, id: 'c2', title: 'Eigene Räumlichkeiten', description: 'Dauerhafte Räume für Unterricht, Gebet und Begegnung.', goalCents: 15_000_000, endsAt: null, active: true, version: 1 },
    { ...cbase, id: 'c3', title: 'Neue Gebetsteppiche', description: null, goalCents: 500_000, endsAt: iso(9 * 1440), active: true, version: 1 },
  ];
  const donations: Donation[] = [
    { id: 'd1', campaignId: 'c1', amountCents: 500_000, donatedAt: iso(-12 * 1440), note: 'Sammlung Freitagsgebet' },
    { id: 'd2', campaignId: 'c1', amountCents: 745_000, donatedAt: iso(-4 * 1440), note: null },
    { id: 'd3', campaignId: 'c2', amountCents: 4_830_000, donatedAt: iso(-30 * 1440), note: null },
    { id: 'd4', campaignId: 'c3', amountCents: 440_000, donatedAt: iso(-3 * 1440), note: null },
    { id: 'd5', campaignId: null, amountCents: 20_000, donatedAt: iso(-1 * 1440), note: null },
  ];
  /** Wie im Backend: Stand und Anzahl ergeben sich aus den Einzelspenden. */
  const withTotals = (c: DemoCampaign): Campaign => {
    const own = donations.filter((d) => d.campaignId === c.id);
    return { ...c, raisedCents: own.reduce((n, d) => n + d.amountCents, 0), donorCount: own.length };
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
    imageUrl: () => null,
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
      createCampaign: async (i) => { requireAdmin(); const c: DemoCampaign = { title: i.title, description: i.description, goalCents: i.goalCents, endsAt: i.endsAt, active: i.active, id: id(), version: 1, publishedAt: iso(0), rich: richFromInput(i.rich) }; campaigns.push(c); return withTotals(c); },
      updateCampaign: async (cid, i) => {
        requireAdmin(); const c = campaigns.find((x) => x.id === cid);
        if (!c) throw new ApiError('Der Eintrag wurde nicht gefunden.', 404);
        if (i.version !== c.version) throw stale();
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
