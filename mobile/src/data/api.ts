import { Campaign, CampaignInput, Donation, DonationInput, SpecialDay, Info, Member, MemberStatus, PrayerDay, Post, PostInput, Profile, Session, Summary, UserRole } from '../domain/types';

/** Fehler mit lesbarer deutscher Meldung für die Anzeige; `status` für gezielte Reaktionen (401, 409). */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

/** Alles, was die Screens vom Server brauchen. Zwei Umsetzungen: HttpApi (Backend) und DemoApi (ohne Server). */
export interface Api {
  posts(): Promise<Post[]>;
  events(fromIso: string, toIso: string): Promise<Post[]>;
  toggleReaction(postId: string): Promise<{ reacted: boolean; count: number }>;
  campaigns(): Promise<Campaign[]>;
  /** `at`: Standort im Raum Berlin (Bezirksmitte); ohne Angabe Berlin-Mitte. */
  prayerTimes(dateKey: string, at?: { lat: number; lon: number }): Promise<PrayerDay>;
  info(): Promise<Info>;
  /** Besondere Tage eines Zeitraums (höchstens 400 Tage), nach Datum sortiert. */
  specialDays(fromKey: string, toKey: string): Promise<SpecialDay[]>;
  login(email: string, password: string): Promise<Session>;
  register(email: string, displayName: string, password: string): Promise<Session>;
  me(): Promise<Profile>;
  registerDevice(token: string): Promise<void>;
  admin: {
    summary(): Promise<Summary>;
    posts(): Promise<Post[]>;
    createPost(input: PostInput): Promise<Post>;
    updatePost(id: string, input: PostInput): Promise<Post>;
    deletePost(id: string): Promise<void>;
    campaigns(): Promise<Campaign[]>;
    createCampaign(input: CampaignInput): Promise<Campaign>;
    updateCampaign(id: string, input: CampaignInput): Promise<Campaign>;
    deleteCampaign(id: string): Promise<void>;
    donations(campaignId?: string | null): Promise<Donation[]>;
    addDonation(input: DonationInput): Promise<Donation>;
    deleteDonation(id: string): Promise<void>;
    members(status?: MemberStatus): Promise<Member[]>;
    setStatus(id: string, status: MemberStatus): Promise<Profile>;
    setRole(id: string, role: UserRole): Promise<Profile>;
  };
}
