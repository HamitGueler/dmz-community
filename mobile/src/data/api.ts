import { Challenge, ChallengeInput, Campaign, CampaignInput, ErrorEntry, Donation, DonationInput, SpecialDay, Info, Member, MemberStatus, PrayerDay, Poll, PollInput, Post, PostInput, Profile, Session, Summary, SupporterInput, SupportReportData, UsageReport, UserRole } from '../domain/types';
import type { UsageItem } from '../domain/usage';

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
  post(id: string): Promise<Post>;
  campaign(id: string): Promise<Campaign>;
  /** Umfragen, die der Betrachter sehen darf, neueste zuerst. */
  polls(): Promise<Poll[]>;
  poll(id: string): Promise<Poll>;
  /** Abstimmen oder die eigene Stimme ändern (nur aktive Mitglieder); leere Liste nimmt die Stimme zurück. */
  vote(pollId: string, optionIds: string[]): Promise<Poll>;
  /** Gemeinde-Challenges, die der Betrachter sehen darf, neueste zuerst (README, Abschnitt 19). */
  challenges(): Promise<Challenge[]>;
  challenge(id: string): Promise<Challenge>;
  /** Eigenen Beitrag eintragen (nur aktive Mitglieder, Challenge läuft). */
  addEntry(challengeId: string, amount: number): Promise<Challenge>;
  /** Eigenen Eintrag ändern oder zurücknehmen. */
  updateEntry(challengeId: string, entryId: string, amount: number): Promise<Challenge>;
  deleteEntry(challengeId: string, entryId: string): Promise<Challenge>;
  /** Adresse eines hochgeladenen Bildes; im Demo-Modus gibt es keine Bilder. */
  imageUrl(id: string): string | null;
  /** Fehler der App an den Server melden; scheitert still, damit die Meldung nie selbst einen Fehler auslöst. */
  reportError(message: string, detail?: string, screen?: string): Promise<void>;
  /** Anonyme Nutzungszähler senden (ohne Anmeldung, ohne Geräte-ID); wirft bei Fehlern, damit die App sie später erneut sendet. */
  sendUsage(items: UsageItem[]): Promise<void>;
  /** Freiwillige App-Unterstützung melden oder ändern (README, Abschnitt 21); `share` nur mit Zustimmung und Anmeldung. */
  reportSupport(id: string, amountCents: number, via: 'webform' | 'standingOrder', share: boolean): Promise<void>;
  /** Gemeldete Unterstützung beenden. */
  endSupport(id: string): Promise<void>;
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
    /** „Erneut anzeigen“: rückt den Eintrag wieder nach oben, optional mit neuer Nachricht. */
    republishPost(id: string, notify: boolean): Promise<Post>;
    republishCampaign(id: string, notify: boolean): Promise<Campaign>;
    /** Bild hochladen (JPEG, PNG, WebP, GIF, höchstens 3 MB); liefert die Bild-ID. */
    uploadImage(uri: string, mimeType: string | null): Promise<string>;
    polls(): Promise<Poll[]>;
    createPoll(input: PollInput): Promise<Poll>;
    updatePoll(id: string, input: PollInput): Promise<Poll>;
    deletePoll(id: string): Promise<void>;
    challenges(): Promise<Challenge[]>;
    createChallenge(input: ChallengeInput): Promise<Challenge>;
    updateChallenge(id: string, input: ChallengeInput): Promise<Challenge>;
    deleteChallenge(id: string): Promise<void>;
    errors(): Promise<ErrorEntry[]>;
    clearErrors(): Promise<void>;
    /** Nutzungsstatistik der letzten `months` Monate (1–24), nur Admins. */
    usage(months: number): Promise<UsageReport>;
    clearUsage(): Promise<void>;
    /** Statistik „Unterstützer“ (Admin und Kasse). */
    supportReport(months: number): Promise<SupportReportData>;
    addSupporter(input: SupporterInput): Promise<void>;
    updateSupporter(id: string, input: SupporterInput): Promise<void>;
    deleteSupporter(id: string): Promise<void>;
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
