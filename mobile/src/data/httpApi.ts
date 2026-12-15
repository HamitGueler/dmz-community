import { Api, ApiError } from './api';
import { getDeviceId } from './storage';
import { Campaign, CampaignInput, Donation, DonationInput, SpecialDay, Info, Member, MemberStatus, PrayerDay, Post, PostInput, Profile, Session, Summary, UserRole } from '../domain/types';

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
    prayerTimes: (d, at) => get<PrayerDay>(`/api/prayer-times?date=${d}${at ? `&lat=${at.lat}&lon=${at.lon}` : ''}`),
    info: () => get<Info>('/api/info'),
    specialDays: (from, to) => get<SpecialDay[]>(`/api/special-days?from=${from}&to=${to}`),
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
