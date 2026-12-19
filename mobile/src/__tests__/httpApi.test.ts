import { ApiError } from '../data/api';
import { createHttpApi } from '../data/httpApi';

jest.mock('../data/storage', () => ({ getDeviceId: async () => 'geraet-1234567890abcdef' }));

type Call = { url: string; init: RequestInit & { headers: Record<string, string> } };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function setup(responses: (Response | Error | 'hang')[], token: string | null = 'tok') {
  const calls: Call[] = [];
  const queue = [...responses];
  global.fetch = jest.fn((url: string, init: Call['init']) => {
    calls.push({ url, init });
    const next = queue.shift();
    if (next === 'hang') {
      // Antwortet nie; endet nur über den Abbruch.
      return new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
    }
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next!);
  }) as unknown as typeof fetch;
  const onUnauthorized = jest.fn();
  const api = createHttpApi({ baseUrl: 'https://api.test', getToken: () => token, onUnauthorized, timeoutMs: 50 });
  return { api, calls, onUnauthorized };
}

describe('HttpApi spricht mit dem Backend', () => {
  it('schickt Token, Geräte-ID und JSON-Körper mit', async () => {
    const { api, calls } = setup([json(200, { id: 'p1' })]);
    await api.admin.createPost({ title: 'X' } as never);
    expect(calls[0].url).toBe('https://api.test/api/admin/posts');
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.headers).toMatchObject({
      Authorization: 'Bearer tok', 'X-Device-Id': 'geraet-1234567890abcdef', 'Content-Type': 'application/json',
    });
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ title: 'X' });
  });

  it('meldet App-Unterstützung ohne Namen ohne Token und Geräte-ID, mit Namen mit Token', async () => {
    const { api, calls } = setup([json(204), json(204), json(204)]);
    await api.reportSupport('id-1', 199, 'webform', false);
    expect(calls[0].url).toBe('https://api.test/api/support/pledges/id-1');
    expect(calls[0].init.method).toBe('PUT');
    expect(calls[0].init.headers.Authorization).toBeUndefined();
    expect(calls[0].init.headers['X-Device-Id']).toBeUndefined();
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ amountCents: 199, via: 'webform', share: false });
    await api.reportSupport('id-1', 500, 'standingOrder', true);
    expect(calls[1].init.headers.Authorization).toBe('Bearer tok');
    await api.endSupport('id-1');
    expect(calls[2].init.method).toBe('DELETE');
    expect(calls[2].init.headers.Authorization).toBeUndefined();
    expect(calls[2].init.headers['X-Device-Id']).toBeUndefined();
  });

  it('schickt bei Anmeldung und Registrierung kein Token mit', async () => {
    const { api, calls } = setup([json(200, { token: 'neu', profile: {} })]);
    await api.login('a@b.de', 'geheim123');
    expect(calls[0].init.headers.Authorization).toBeUndefined();
  });

  it('liefert bei 204 nichts und bei GET keinen Content-Type', async () => {
    const { api, calls } = setup([json(204)]);
    await expect(api.admin.deletePost('p1')).resolves.toBeUndefined();
    const { api: api2, calls: calls2 } = setup([json(200, [])]);
    await api2.posts();
    expect(calls[0].init.method).toBe('DELETE');
    expect(calls2[0].init.headers['Content-Type']).toBeUndefined();
  });

  it('zeigt die Meldung des Servers: Titel oder erster Prüffehler', async () => {
    const { api } = setup([json(409, { title: 'Schon registriert.' }), json(400, { title: 'One or more validation errors', errors: { title: ['Bitte einen Titel eingeben.'] } })]);
    await expect(api.register('a@b.de', 'A', 'geheim123')).rejects.toMatchObject({ message: 'Schon registriert.', status: 409 });
    await expect(api.admin.createPost({} as never)).rejects.toMatchObject({ message: 'Bitte einen Titel eingeben.', status: 400 });
  });

  it('fällt ohne lesbare Antwort auf eine deutsche Meldung je Status zurück', async () => {
    const { api } = setup([new Response('kaputt', { status: 404 }), new Response(null, { status: 503 })]);
    await expect(api.post('x')).rejects.toMatchObject({ message: 'Der Eintrag wurde nicht gefunden.', status: 404 });
    await expect(api.post('y')).rejects.toMatchObject({ message: 'Der Server hat einen Fehler gemeldet. Bitte später erneut versuchen.', status: 503 });
  });

  it('meldet bei 401 mit Token ab, ohne Token nicht', async () => {
    const withToken = setup([json(401)]);
    await expect(withToken.api.me()).rejects.toBeInstanceOf(ApiError);
    expect(withToken.onUnauthorized).toHaveBeenCalledTimes(1);
    const guest = setup([json(401)], null);
    await expect(guest.api.me()).rejects.toMatchObject({ status: 401 });
    expect(guest.onUnauthorized).not.toHaveBeenCalled();
  });

  it('unterscheidet fehlende Verbindung und Zeitüberschreitung', async () => {
    const { api } = setup([new TypeError('Network request failed'), 'hang']);
    await expect(api.posts()).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/Keine Verbindung/) });
    await expect(api.posts()).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/antwortet nicht/) });
  });

  it('lädt Bilder als Formular hoch, mit Anmeldung, und meldet 401 ebenso ab', async () => {
    const ok = setup([json(201, { id: 'bild-1' })]);
    await expect(ok.api.admin.uploadImage('file:///bild.jpg', null)).resolves.toBe('bild-1');
    expect(ok.calls[0].init.body).toBeInstanceOf(FormData);
    expect(ok.calls[0].init.headers.Authorization).toBe('Bearer tok');
    expect(ok.calls[0].init.headers['Content-Type']).toBeUndefined();
    const expired = setup([json(401)]);
    await expect(expired.api.admin.uploadImage('file:///bild.jpg', 'image/png')).rejects.toMatchObject({ status: 401 });
    expect(expired.onUnauthorized).toHaveBeenCalled();
  });

  it('Fehlermeldungen an den Server scheitern still', async () => {
    const { api } = setup([new TypeError('offline')]);
    await expect(api.reportError('Fehler')).resolves.toBeUndefined();
  });
});
