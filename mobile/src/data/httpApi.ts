import { localPrayerTimes, localSpecialDays } from './localCalc';
import { Api, ApiError } from './api';
import { getDeviceId } from './storage';
import { Challenge, ChallengeInput, Campaign, CampaignInput, ErrorEntry, Donation, DonationInput, Info, Member, MemberStatus, Poll, PollInput, Post, PostInput, Profile, Session, Summary, SupporterInput, SupportReportData, UsageReport, UserRole } from '../domain/types';

type Opts = {
  baseUrl: string;
  getToken: () => string | null;
  onUnauthorized?: () => void;
  /** Zeitlimit je Anfrage in ms; Bild-Uploads bekommen das Dreifache. Standard 20 s. */
  timeoutMs?: number;
};

const OFFLINE = 'Keine Verbindung zum Server. Bitte Internet prüfen und erneut versuchen.';
const TIMEOUT = 'Der Server antwortet nicht. Bitte später erneut versuchen.';

/** Verständliche Meldung statt technischer Details (keine stillen Fehler, README Abschnitt 3). */
export async function toError(res: Response): Promise<ApiError> {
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

export function createHttpApi({ baseUrl, getToken, onUnauthorized, timeoutMs = 20_000 }: Opts): Api {
  /**
   * Eine Anfrage mit Anmeldung, Geräte-ID und Zeitlimit. Ohne Antwort innerhalb des Limits wird sie abgebrochen,
   * damit kein Bildschirm endlos lädt. 401 mit Token meldet ab (Sitzung abgelaufen oder Konto entfernt).
   * `anonymous`: weder Anmeldung noch Geräte-ID (Nutzungszähler, README Abschnitt 20).
   */
  async function request(method: string, path: string, body: BodyInit | undefined, extra: Record<string, string>, auth: boolean, limit: number, anonymous = false): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json', ...extra };
    const token = getToken();
    if (auth && token && !anonymous) headers.Authorization = `Bearer ${token}`;
    if (!anonymous) headers['X-Device-Id'] = await getDeviceId();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), limit);
    let res: Response;
    try {
      res = await fetch(baseUrl + path, { method, headers, body, signal: abort.signal });
    } catch {
      throw new ApiError(abort.signal.aborted ? TIMEOUT : OFFLINE, 0);
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 401 && auth && token) onUnauthorized?.();
    if (!res.ok) throw await toError(res);
    return res;
  }

  async function call<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
    const json = body === undefined ? undefined : JSON.stringify(body);
    const res = await request(method, path, json, json === undefined ? {} : { 'Content-Type': 'application/json' }, auth, timeoutMs);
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
    sendUsage: async (items) => {
      if (items.length === 0) return;
      await request('POST', '/api/usage', JSON.stringify({ events: items }), { 'Content-Type': 'application/json' }, false, timeoutMs, true);
    },
    prayerTimes: localPrayerTimes,
    info: () => get<Info>('/api/info'),
    specialDays: localSpecialDays,
    login: (email, password) => call<Session>('POST', '/api/auth/login', { email, password }, false),
    register: (email, displayName, password) => call<Session>('POST', '/api/auth/register', { email, displayName, password }, false),
    me: () => get<Profile>('/api/me'),
    registerDevice: (token) => send('POST', '/api/devices', { token }),
    // Ohne Namen ohne Anmeldung und ohne Geräte-ID senden, damit die Meldung sich keiner Person zuordnen lässt.
    reportSupport: async (id, amountCents, via, share) => {
      await request('PUT', `/api/support/pledges/${id}`, JSON.stringify({ amountCents, via, share }), { 'Content-Type': 'application/json' }, share, timeoutMs, !share);
    },
    endSupport: async (id) => { await request('DELETE', `/api/support/pledges/${id}`, undefined, {}, false, timeoutMs, true); },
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
        const res = await request('POST', '/api/admin/images', form, {}, true, timeoutMs * 3);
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
      usage: (months) => get<UsageReport>(`/api/admin/usage?months=${months}`),
      clearUsage: () => send('DELETE', '/api/admin/usage'),
      supportReport: (months) => get<SupportReportData>(`/api/admin/support?months=${months}`),
      addSupporter: async (i: SupporterInput) => { await send('POST', '/api/admin/support', i); },
      updateSupporter: (id, i: SupporterInput) => send('PUT', `/api/admin/support/${id}`, i),
      deleteSupporter: (id) => send('DELETE', `/api/admin/support/${id}`),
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
