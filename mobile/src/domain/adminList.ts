import { tr } from '../i18n/lang';
import { formatCents } from './format';
import { kindLabel } from './rules';
import { Campaign, Challenge, Poll, Post } from './types';

/**
 * Inhalte der Verwaltung (README, Abschnitt 6): Beiträge, Umfragen, Challenges und Spendenaktionen, neueste zuerst,
 * mit Status-Etiketten (Entwurf, Öffentlich, Mitglieder, Läuft, Beendet, Geplant).
 * Entwürfe aller Arten gehören nur zur Gruppe `draft` (eigener Abschnitt „Entwürfe“); die übrigen Gruppen und „Alle“ zeigen Veröffentlichtes.
 */
export type AdminGroup = 'post' | 'draft' | 'poll' | 'challenge' | 'campaign';
export type AdminStatus = 'draft' | 'public' | 'members' | 'running' | 'ended' | 'upcoming';
export type AdminItem = {
  key: string; title: string; type: string; at: string; status: AdminStatus[]; groups: AdminGroup[]; detail: string | null;
  open: { name: 'post' | 'poll' | 'challenge' | 'campaign' | 'campaignDetail' | 'postDetail'; id: string };
};
export type AdminFilter = 'all' | AdminGroup;

const vis = (v: Post['visibility']): AdminStatus => (v === 'members' ? 'members' : 'public');

/** Ein Entwurf öffnet immer das Formular (die öffentliche Ansicht gibt es noch nicht). */
const draftItem = (key: string, title: string, type: string, at: string, open: AdminItem['open']): AdminItem =>
  ({ key, title, type, at, status: ['draft'], groups: ['draft'], detail: null, open });

export function adminItems(input: { posts: Post[]; polls: Poll[]; challenges: Challenge[]; campaigns: Campaign[] }): AdminItem[] {
  const out: AdminItem[] = [
    ...input.posts.map((p): AdminItem => (p.draft ? draftItem(`post-${p.id}`, p.title, tr(kindLabel[p.kind]), p.publishedAt, { name: 'post', id: p.id }) : {
      key: `post-${p.id}`, title: p.title, type: tr(kindLabel[p.kind]), at: p.publishedAt,
      status: [vis(p.visibility)], groups: ['post'], detail: null, open: { name: 'postDetail', id: p.id },
    })),
    ...input.polls.map((p): AdminItem => (p.draft ? draftItem(`poll-${p.id}`, p.question, tr('Umfrage'), p.publishedAt, { name: 'poll', id: p.id }) : {
      key: `poll-${p.id}`, title: p.question, type: tr('Umfrage'), at: p.publishedAt,
      status: [p.closed ? 'ended' : 'running', vis(p.visibility)], groups: ['poll'], detail: p.voters === null ? null : p.voters === 1 ? tr('1 Stimme') : tr('{0} Stimmen', p.voters),
      open: { name: 'poll', id: p.id },
    })),
    ...input.challenges.map((c): AdminItem => (c.draft ? draftItem(`challenge-${c.id}`, c.title, tr('Challenge'), c.publishedAt, { name: 'challenge', id: c.id }) : {
      key: `challenge-${c.id}`, title: c.title, type: tr('Challenge'), at: c.publishedAt,
      status: [c.state === 'ended' ? 'ended' : c.state === 'upcoming' ? 'upcoming' : 'running', vis(c.visibility)],
      groups: ['challenge'], detail: null, open: { name: 'challenge', id: c.id },
    })),
    ...input.campaigns.map((c): AdminItem => (c.draft ? draftItem(`campaign-${c.id}`, c.title, tr('Spendenaktion'), c.publishedAt, { name: 'campaign', id: c.id }) : {
      key: `campaign-${c.id}`, title: c.title, type: tr('Spendenaktion'), at: c.publishedAt,
      status: [c.active ? 'running' : 'ended'], groups: ['campaign'], detail: tr('{0} von {1}', formatCents(c.raisedCents), formatCents(c.goalCents)),
      open: { name: 'campaignDetail', id: c.id },
    })),
  ];
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/** `all`: alles Veröffentlichte; `draft`: nur Entwürfe; sonst die Art (ohne Entwürfe). */
export const filterAdminItems = (items: AdminItem[], f: AdminFilter) =>
  items.filter((i) => (f === 'all' ? !i.groups.includes('draft') : i.groups.includes(f)));

export const ADMIN_STATUS_LABEL: Record<AdminStatus, string> = { draft: 'Entwurf', public: 'Öffentlich', members: 'Mitglieder', running: 'Läuft', ended: 'Beendet', upcoming: 'Geplant' };
