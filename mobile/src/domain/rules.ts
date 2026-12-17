import { MemberStatus, UserRole, Post, PostKind, Profile, Visibility } from './types';

/**
 * Anzeige-Regeln. Was jemand sehen darf, entscheidet im verbundenen Modus nur das Backend
 * (README, Abschnitt 4); `canSee` gilt nur für den Demo-Modus ohne Server.
 */
export const isActiveMember = (p: Profile | null | undefined) => p?.status === 'active';
export const isAdmin = (p: Profile | null | undefined) => p?.status === 'active' && p.role === 'admin';
const active = (p: Profile | null | undefined) => p?.status === 'active' ? p.role : null;
/** Redaktion schreibt Beiträge, Kasse erfasst Spenden, Admin darf alles; jeder dieser Zugänge öffnet die Verwaltung. */
export const canEdit = (p: Profile | null | undefined) => { const r = active(p); return r === 'admin' || r === 'editor'; };
export const canCash = (p: Profile | null | undefined) => { const r = active(p); return r === 'admin' || r === 'treasurer'; };
export const isStaff = (p: Profile | null | undefined) => active(p) !== null && active(p) !== 'member';
export const roleLabel: Record<UserRole, string> = { member: 'Mitglied', admin: 'Admin', editor: 'Redaktion', treasurer: 'Kasse' };
export const canSee = (v: Visibility, p: Profile | null | undefined) => v === 'public' || isActiveMember(p);

export const statusLabel: Record<MemberStatus, string> = { pending: 'Wartet auf Freischaltung', active: 'Aktives Mitglied', blocked: 'Gesperrt' };
export const visibilityLabel: Record<Visibility, string> = { public: 'Öffentlich', members: 'Nur aktive Mitglieder' };
export const kindLabel: Record<PostKind, string> = { news: 'Neuigkeit', event: 'Termin', family: 'Familie', condolence: 'Trauer' };

export const EVENT_CATEGORIES = ['Gemeinde', 'Unterricht', 'Gemeindereise', 'Freitagabend'] as const;
export const FAMILY_CATEGORIES = ['Hochzeit', 'Geburt'] as const;

/** Filter der Startseite. */
export type FeedFilter = 'all' | 'news' | 'event' | 'family' | 'donate' | 'condolence' | 'poll' | 'challenge';
export const feedFilters: { id: FeedFilter; label: string }[] = [
  { id: 'all', label: 'Alle' }, { id: 'news', label: 'Neuigkeiten' }, { id: 'event', label: 'Termine' },
  { id: 'family', label: 'Familie' }, { id: 'challenge', label: 'Challenges' }, { id: 'poll', label: 'Umfragen' }, { id: 'donate', label: 'Spenden' }, { id: 'condolence', label: 'Trauer' },
];
export const matchesFilter = (p: Post, f: FeedFilter) => f === 'all' || f === p.kind;

/**
 * Alles, was die Verwaltung neu anlegen kann (README, Abschnitt 6), in einer Liste für „Neu anlegen“ in der Verwaltung und den
 * Knopf „Neu“ auf Start. Jede Beitragsart steht einzeln da, dazu Spendenaktion, Umfrage und Challenge (Wunsch HG: alle Arten wählbar).
 */
export type CreateKind = PostKind | 'campaign' | 'poll' | 'challenge';
export const CREATE_KINDS: { id: CreateKind; label: string; hint: string }[] = [
  { id: 'news', label: 'Neuigkeit', hint: 'Nachricht oder Hinweis der Gemeinde' },
  { id: 'event', label: 'Termin', hint: 'Mit Datum, Uhrzeit und Zusagen' },
  { id: 'family', label: 'Familie', hint: 'Hochzeit oder Geburt, mit Mabruk' },
  { id: 'condolence', label: 'Trauer', hint: 'Todesnachricht mit Totengebet' },
  { id: 'campaign', label: 'Spendenaktion', hint: 'Ziel, Stand und Spendenknopf' },
  { id: 'poll', label: 'Umfrage', hint: 'Frage mit Antworten zum Abstimmen' },
  { id: 'challenge', label: 'Challenge', hint: 'Gemeinsames Ziel mit Balken' },
];
