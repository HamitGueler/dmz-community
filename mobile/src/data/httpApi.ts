import { localPrayerTimes, localSpecialDays } from './localCalc';
import { Api, ApiError } from './api';
import { getDeviceId } from './storage';
import { Challenge, ChallengeInput, Campaign, CampaignInput, ErrorEntry, Donation, DonationInput, SpecialDay, Info, Member, MemberStatus, PrayerDay, Poll, PollInput, Post, PostInput, Profile, Session, Summary, UserRole } from '../domain/types';

type Opts = { baseUrl: string; getToken: () => string | null; onUnauthorized?: () => void };

/** Verständliche Meldung statt technischer Details (keine stillen Fehler, README Abschnitt 3). */
async function toError(res: Response): Promise<ApiError> {
  let detail = '';
  try {
    const body = await res.json();
    if (typeof body?.title === 'string' && body.errors === undefined) detail = body.title;
    else if (body?.errors) detail = String(Object.values(body.errors as Record<string, string[]>)[0]?.[0] ?? '');
  } catch { /* keine JSON-Antwort */ }
  const fallback: Record<number, string> = {
    401: 'Bitte melde dich an.', 403: 'Dafür fehlt die Berechtigung.', 404: 'Der Eintrag wurde nicht gefunden.',
    409: 'Der Eintrag wurde inzwischen geändert. Bitte neu laden.', 429: 'Zu viele Versuche. Bitte warte kurz.',
  };
  return new ApiError(detail || fallback[res.status] || 'Der Server hat einen Fehler gemeldet. Bitte später erneut versuchen.', res.status);
}

export function createHttpApi({ baseUrl, getToken, onUnauthorized }: Opts): Api {
  async function call<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = getToken();
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    headers['X-Device-Id'] = await getDeviceId();
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let res: Response;
    try {
      res = await fetch(baseUrl + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new ApiError('Keine Verbindung zum Server. Bitte Internet prüfen und erneut versuchen.', 0);
    }
    if (res.status === 401 && token) onUnauthorized?.();
    if (!res.ok) throw await toError(res);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }
  const get = <T,>(p: string) => call<T>('GET', p);
  const send = <T,>(m: string, p: string, b?: unknown) => call<T>(m, p, b);

  return {
    posts: () => get<Post[]>('/api/posts'),
    events: (from, to) => get<Post[]>(`/api/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
    toggleReaction: (id) => send('POST', `/api/posts/${id}/reaction`),
    campaigns: () => get<Campaign[]>('/api/campaigns'),
    post: (id) => get<Post>(`/api/posts/${id}`),
    campaign: (id) => get<Campaign>(`/api/campaigns/${id}`),
    polls: () => get<Poll[]>('/api/polls'),
    poll: (id) => get<Poll>(`/api/polls/${id}`),
    vote: (id, optionIds) => send('PUT', `/api/polls/${id}/vote`, { optionIds }),
    challenges: () => get<Challenge[]>('/api/challenges'),
    challenge: (id) => get<Challenge>(`/api/challenges/${id}`),
    addEntry: (id, amount) => send('POST', `/api/challenges/${id}/entries`, { amount }),
    updateEntry: (id, entryId, amount) => send('PUT', `/api/challenges/${id}/entries/${entryId}`, { amount }),
    deleteEntry: (id, entryId) => send('DELETE', `/api/challenges/${id}/entries/${entryId}`),
    imageUrl: (id) => `${baseUrl}/api/images/${id}`,
    reportError: async (message, detail, screen) => {
      try { await call<void>('POST', '/api/client-errors', { message, detail, screen }, false); } catch { /* Meldung des Fehlers darf nie selbst stören */ }
    },
    prayerTimes: localPrayerTimes,
    info: () => get<Info>('/api/info'),
    specialDays: localSpecialDays,
    login: (email, password) => call<Session>('POST', '/api/auth/login', { email, password }, false),
    register: (email, displayName, password) => call<Session>('POST', '/api/auth/register', { email, displayName, password }, false),
    me: () => get<Profile>('/api/me'),
    registerDevice: (token) => send('POST', '/api/devices', { token }),
    admin: {
      summary: () => get<Summary>('/api/admin/summary'),
      posts: () => get<Post[]>('/api/admin/posts'),
      createPost: (i: PostInput) => send('POST', '/api/admin/posts', i),
      updatePost: (id, i) => send('PUT', `/api/admin/posts/${id}`, i),
      deletePost: (id) => send('DELETE', `/api/admin/posts/${id}`),
      republishPost: (id, notify) => send('POST', `/api/admin/posts/${id}/republish`, { notify }),
      republishCampaign: (id, notify) => send('POST', `/api/admin/campaigns/${id}/republish`, { notify }),
      uploadImage: async (uri, mimeType) => {
        const form = new FormData();
        // React Native nimmt für Dateien ein Objekt mit uri, name und type.
        form.append('file', { uri, name: 'bild', type: mimeType ?? 'image/jpeg' } as unknown as Blob);
        const token = getToken();
        let res: Response;
        try {
          res = await fetch(`${baseUrl}/api/admin/images`, { method: 'POST', headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: form });
        } catch { throw new ApiError('Keine Verbindung zum Server. Bitte Internet prüfen und erneut versuchen.', 0); }
        if (!res.ok) throw await toError(res);
        return ((await res.json()) as { id: string }).id;
      },
      polls: () => get<Poll[]>('/api/admin/polls'),
      createPoll: (i: PollInput) => send('POST', '/api/admin/polls', i),
      updatePoll: (id, i: PollInput) => send('PUT', `/api/admin/polls/${id}`, i),
      deletePoll: (id) => send('DELETE', `/api/admin/polls/${id}`),
      challenges: () => get<Challenge[]>('/api/admin/challenges'),
      createChallenge: (i: ChallengeInput) => send('POST', '/api/admin/challenges', i),
      updateChallenge: (id, i: ChallengeInput) => send('PUT', `/api/admin/challenges/${id}`, i),
      deleteChallenge: (id) => send('DELETE', `/api/admin/challenges/${id}`),
      errors: () => get<ErrorEntry[]>('/api/admin/errors'),
      clearErrors: () => send('DELETE', '/api/admin/errors'),
      campaigns: () => get<Campaign[]>('/api/admin/campaigns'),
      createCampaign: (i: CampaignInput) => send('POST', '/api/admin/campaigns', i),
      updateCampaign: (id, i) => send('PUT', `/api/admin/campaigns/${id}`, i),
      deleteCampaign: (id) => send('DELETE', `/api/admin/campaigns/${id}`),
      donations: (campaignId) => get<Donation[]>(campaignId === undefined ? '/api/admin/donations' : campaignId === null ? '/api/admin/donations?general=true' : `/api/admin/donations?campaignId=${campaignId}`),
      addDonation: (i: DonationInput) => send('POST', '/api/admin/donations', i),
      deleteDonation: (id) => send('DELETE', `/api/admin/donations/${id}`),
      members: (status?: MemberStatus) => get<Member[]>(`/api/admin/members${status ? `?status=${status}` : ''}`),
      setStatus: (id, status) => send('POST', `/api/admin/members/${id}/status`, { status }),
      setRole: (id, role: UserRole) => send('POST', `/api/admin/members/${id}/role`, { role }),
    },
  };
}
