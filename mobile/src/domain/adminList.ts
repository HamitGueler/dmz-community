import { tr } from '../i18n/lang';
import { formatCents } from './format';
import { kindLabel } from './rules';
import { Campaign, Challenge, Poll, Post } from './types';

/**
 * Inhalte der Verwaltung in einer Liste (README, Abschnitt 6): Beiträge, Umfragen, Challenges und Spendenaktionen,
 * neueste zuerst, mit Status-Etiketten (Entwurf, Öffentlich, Mitglieder, Läuft, Beendet). Gefiltert wird über `group`.
 */
export type AdminGroup = 'post' | 'draft' | 'poll' | 'challenge' | 'campaign';
export type AdminStatus = 'draft' | 'public' | 'members' | 'running' | 'ended' | 'upcoming';
export type AdminItem = {
  key: string; title: string; type: string; at: string; status: AdminStatus[]; groups: AdminGroup[]; detail: string | null;
  open: { name: 'post' | 'poll' | 'challenge' | 'campaignDetail' | 'postDetail'; id: string };
};
export type AdminFilter = 'all' | AdminGroup;

const vis = (v: Post['visibility']): AdminStatus => (v === 'members' ? 'members' : 'public');

export function adminItems(input: { posts: Post[]; polls: Poll[]; challenges: Challenge[]; campaigns: Campaign[] }): AdminItem[] {
  const out: AdminItem[] = [
    ...input.posts.map((p): AdminItem => ({
      key: `post-${p.id}`, title: p.title, type: tr(kindLabel[p.kind]), at: p.publishedAt,
      status: p.draft ? ['draft'] : [vis(p.visibility)], groups: p.draft ? ['post', 'draft'] : ['post'], detail: null,
      open: p.draft ? { name: 'post', id: p.id } : { name: 'postDetail', id: p.id },
    })),
    ...input.polls.map((p): AdminItem => ({
      key: `poll-${p.id}`, title: p.question, type: tr('Umfrage'), at: p.publishedAt,
      status: [p.closed ? 'ended' : 'running', vis(p.visibility)], groups: ['poll'], detail: p.voters === null ? null : p.voters === 1 ? tr('1 Stimme') : tr('{0} Stimmen', p.voters),
      open: { name: 'poll', id: p.id },
    })),
    ...input.challenges.map((c): AdminItem => ({
      key: `challenge-${c.id}`, title: c.title, type: tr('Challenge'), at: c.publishedAt,
      status: c.draft ? ['draft'] : [c.state === 'ended' ? 'ended' : c.state === 'upcoming' ? 'upcoming' : 'running', vis(c.visibility)],
      groups: c.draft ? ['challenge', 'draft'] : ['challenge'], detail: null,
      open: { name: 'challenge', id: c.id },
    })),
    ...input.campaigns.map((c): AdminItem => ({
      key: `campaign-${c.id}`, title: c.title, type: tr('Spendenaktion'), at: c.publishedAt,
      status: [c.active ? 'running' : 'ended'], groups: ['campaign'], detail: tr('{0} von {1}', formatCents(c.raisedCents), formatCents(c.goalCents)),
      open: { name: 'campaignDetail', id: c.id },
    })),
  ];
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export const filterAdminItems = (items: AdminItem[], f: AdminFilter) => (f === 'all' ? items : items.filter((i) => i.groups.includes(f)));

export const ADMIN_STATUS_LABEL: Record<AdminStatus, string> = { draft: 'Entwurf', public: 'Öffentlich', members: 'Mitglieder', running: 'Läuft', ended: 'Beendet', upcoming: 'Geplant' };
