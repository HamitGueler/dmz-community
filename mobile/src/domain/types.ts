/** Modell der App, spiegelt die API (backend/DMZ.Community.Api/Endpoints/Dtos.cs). */
export type Visibility = 'public' | 'members';
export type PostKind = 'news' | 'event' | 'family' | 'condolence';
export type UserRole = 'member' | 'admin' | 'editor' | 'treasurer';
export type MemberStatus = 'pending' | 'active' | 'blocked';

export type Profile = { id: string; email: string; displayName: string; role: UserRole; status: MemberStatus };
export type Session = { token: string; profile: Profile };

/** Ausführliche Inhalte eines Beitrags oder einer Aktion (Detailseite) und der Rhythmus für „Erneut anzeigen“. */
export type LinkItem = { title: string | null; url: string | null };
export type Rich = { details: string | null; imageId: string | null; links: LinkItem[]; youtubeId: string | null; repeatEveryDays: number | null; nextRepeatAt: string | null };
export type RichInput = { details: string | null; imageId: string | null; links: LinkItem[]; youtube: string | null; repeatEveryDays: number | null; nextRepeatAt: string | null };
export const EMPTY_RICH: Rich = { details: null, imageId: null, links: [], youtubeId: null, repeatEveryDays: null, nextRepeatAt: null };

export type Post = {
  id: string; kind: PostKind; title: string; body: string; visibility: Visibility; publishedAt: string;
  startsAt: string | null; endsAt: string | null; place: string | null; category: string | null;
  version: number; reactionCount: number; reacted: boolean; rich: Rich;
  /** Entwurf: nur in der Verwaltung sichtbar (README, Abschnitt 6). */
  draft?: boolean;
};

/** Eingabe der Verwaltung. `startsAt`/`endsAt` als ISO-Zeit (UTC). */
export type PostInput = {
  kind: PostKind; title: string; body: string; visibility: Visibility; startsAt: string | null; endsAt: string | null;
  place: string | null; category: string | null; version: number | null; notify: boolean; rich?: RichInput;
  /** Als Entwurf speichern; `false` bei einem Entwurf veröffentlicht ihn (mit `notify` auch als Nachricht). */
  draft?: boolean;
};

/** Geld immer als ganzzahlige Cent. */
export type Campaign = {
  id: string; title: string; description: string | null; goalCents: number; raisedCents: number; donorCount: number;
  endsAt: string | null; active: boolean; version: number; publishedAt: string; rich: Rich;
  /** Wann der Spendenstand zuletzt aktualisiert wurde (UTC), sonst null. */
  raisedUpdatedAt?: string | null;
  /** Entwurf: nur in der Verwaltung sichtbar; beim Speichern mit `draft: false` veröffentlicht. */
  draft?: boolean;
};
/** Stand und Zahl der Spenden: von der Redaktion in der Aktion gepflegt, plus erfasste Einzelspenden (späterer Import). */
/** `raisedCents`/`donorCount`: Spendenstand, den die Redaktion aus FundraisingBox oder dem Kontoauszug überträgt; leer lässt den Stand unverändert. */
export type CampaignInput = Omit<Campaign, 'id' | 'version' | 'raisedCents' | 'donorCount' | 'publishedAt' | 'rich' | 'raisedUpdatedAt'> & { version: number | null; rich?: RichInput; raisedCents?: number | null; donorCount?: number | null };
export type Donation = { id: string; campaignId: string | null; amountCents: number; donatedAt: string; note: string | null };
export type DonationInput = { campaignId: string | null; amountCents: number; donatedAt: string | null; note: string | null };

/** Besonderer Tag im Hijri-Jahr (Weiße Tage, Aschura, Feste …); `verse` als „Sure:Vers“. */
export type SpecialDay = { date: string; id: string; title: string; hint: string; kind: 'fasten' | 'fest' | 'nacht' | 'info'; verse: string | null; /** Kurzer, motivierender Text zum Tag (wie in der Erinnerung). */ message?: string | null };

export type PrayerTime = { id: string; name: string; arabic: string; time: string; at: string };
export type PrayerDay = { date: string; hijri: string; times: PrayerTime[] };

export type Info = {
  name: string; iban: string | null; accountHolder: string | null; purpose: string | null; paypalUrl: string | null;
  address: string | null; contact: string | null;
};

export type Member = { id: string; email: string; displayName: string; role: UserRole; status: MemberStatus; createdAt: string };
export type Summary = { members: number; pending: number; posts: number; campaigns: number };

/** Nutzungsstatistik (README, Abschnitt 20): Monat „yyyy-MM“ mit Zählern je Ereignis. */
/** Statistik „Unterstützer“ in der Verwaltung (README, Abschnitt 21). Namen nur mit Zustimmung oder als Eintrag der Verwaltung. */
export type SupporterVia = 'webform' | 'standingOrder' | 'other';
export type SupportMonth = { month: string; active: number; started: number; ended: number; monthlyCents: number };
export type Supporter = { id: string | null; source: 'app' | 'admin'; name: string; amountCents: number; via: SupporterVia; startedOn: string; endedOn: string | null };
export type SupportReportData = { active: number; monthlyCents: number; averageCents: number; fromApp: number; fromAdmin: number; anonymous: number;
  byVia: Record<string, number>; months: SupportMonth[]; supporters: Supporter[] };
export type SupporterInput = { amountCents: number; via: SupporterVia; startedOn: string; endedOn: string | null; label: string };
export type UsageMonth = { month: string; counts: Record<string, number> };
/** Meistgesehene Beiträge und Aktionen im Zeitraum: Aufrufe der Detailseite und geöffnete Links/Videos. */
export type UsageTop = { id: string; kind: 'post' | 'campaign'; title: string; views: number; opens: number };
export type UsageReport = { from: string; to: string; months: UsageMonth[]; top: UsageTop[] };

export type ErrorEntry = { id: string; at: string; source: 'app' | 'server'; message: string; detail: string | null; where: string | null };

/** Umfrage (README, Abschnitt 18). `votes`/`voters` sind null, solange der Betrachter das Ergebnis nicht sehen darf. */
export type PollOption = { id: string; text: string; votes: number | null };
export type Poll = {
  id: string; question: string; description: string | null; visibility: Visibility; multipleChoice: boolean; showResults: boolean;
  closesAt: string | null; closed: boolean; publishedAt: string; version: number; options: PollOption[]; voters: number | null;
  /** Eigene Antworten (IDs); leer, wenn noch nicht abgestimmt. */
  myVotes: string[];
  /** Darf der Betrachter jetzt abstimmen (aktives Mitglied, Umfrage läuft, kein Entwurf)? */
  canVote: boolean;
  /** Entwurf: nur in der Verwaltung sichtbar, keine Abstimmung. */
  draft?: boolean;
};
/** `options[].id`: bestehende Antwort (Stimmen bleiben), null = neue Antwort. `notify`: Nachricht beim Veröffentlichen. `draft`: als Entwurf speichern. */
export type PollInput = {
  question: string; description: string | null; visibility: Visibility; multipleChoice: boolean; showResults: boolean;
  closesAt: string | null; closed: boolean; options: { id: string | null; text: string }[]; version: number | null; notify: boolean; draft?: boolean;
};

/** Gemeinde-Challenge (README, Abschnitt 19). `total`/`participants` für alle gleich, ohne Namen; `mine`/`myLast` nur für das eigene Konto. */
export type ChallengeState = 'upcoming' | 'running' | 'ended';
export type ChallengeEntry = { id: string; amount: number; at: string };
export type Challenge = {
  id: string; title: string; description: string | null; unit: string; goal: number; total: number; participants: number;
  startsAt: string; endsAt: string; visibility: Visibility; counter: boolean; notifyOnGoal: boolean; goalReachedAt: string | null;
  draft: boolean; publishedAt: string; version: number; state: ChallengeState;
  /** Summe der eigenen Einträge. */
  mine: number;
  /** Letzter eigener Eintrag (zum Ändern oder Rückgängigmachen). */
  myLast: ChallengeEntry | null;
  /** Darf der Betrachter jetzt beitragen (aktives Mitglied, Challenge läuft)? */
  canContribute: boolean;
};
/** `startsAt` null = sofort. `notify`: Nachricht beim Veröffentlichen. `draft`: als Entwurf speichern. */
export type ChallengeInput = {
  title: string; description: string | null; unit: string; goal: number; startsAt: string | null; endsAt: string;
  visibility: Visibility; counter: boolean; notifyOnGoal: boolean; version: number | null; notify: boolean; draft: boolean;
};
