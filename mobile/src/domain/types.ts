/** Modell der App, spiegelt die API (backend/DMZ.Community.Api/Endpoints/Dtos.cs). */
export type Visibility = 'public' | 'members';
export type PostKind = 'news' | 'event' | 'family' | 'condolence';
export type UserRole = 'member' | 'admin';
export type MemberStatus = 'pending' | 'active' | 'blocked';

export type Profile = { id: string; email: string; displayName: string; role: UserRole; status: MemberStatus };
export type Session = { token: string; profile: Profile };

export type Post = {
  id: string; kind: PostKind; title: string; body: string; visibility: Visibility; publishedAt: string;
  startsAt: string | null; endsAt: string | null; place: string | null; category: string | null;
  version: number; reactionCount: number; reacted: boolean;
};

/** Eingabe der Verwaltung. `startsAt`/`endsAt` als ISO-Zeit (UTC). */
export type PostInput = {
  kind: PostKind; title: string; body: string; visibility: Visibility; startsAt: string | null; endsAt: string | null;
  place: string | null; category: string | null; version: number | null; notify: boolean;
};

/** Geld immer als ganzzahlige Cent. */
export type Campaign = {
  id: string; title: string; description: string | null; goalCents: number; raisedCents: number; donorCount: number;
  endsAt: string | null; active: boolean; version: number;
};
/** Stand und Zahl der Spenden berechnet der Server aus den erfassten Einzelspenden; sie werden nie von Hand eingetragen. */
export type CampaignInput = Omit<Campaign, 'id' | 'version' | 'raisedCents' | 'donorCount'> & { version: number | null };
export type Donation = { id: string; campaignId: string | null; amountCents: number; donatedAt: string; note: string | null };
export type DonationInput = { campaignId: string | null; amountCents: number; donatedAt: string | null; note: string | null };

/** Besonderer Tag im Hijri-Jahr (Weiße Tage, Aschura, Feste …); `verse` als „Sure:Vers“. */
export type SpecialDay = { date: string; id: string; title: string; hint: string; kind: 'fasten' | 'fest' | 'nacht' | 'info'; verse: string | null };

export type PrayerTime = { id: string; name: string; arabic: string; time: string; at: string };
export type PrayerDay = { date: string; hijri: string; times: PrayerTime[] };

export type Info = {
  name: string; iban: string | null; accountHolder: string | null; purpose: string | null; paypalUrl: string | null;
  address: string | null; contact: string | null;
};

export type Member = { id: string; email: string; displayName: string; role: UserRole; status: MemberStatus; createdAt: string };
export type Summary = { members: number; pending: number; posts: number; campaigns: number };
