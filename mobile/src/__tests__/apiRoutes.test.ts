import fs from 'fs';
import path from 'path';
import { Api } from '../data/api';
import { createHttpApi } from '../data/httpApi';

jest.mock('../data/storage', () => ({ getDeviceId: async () => 'geraet-1234567890abcdef' }));

/**
 * Vertrag zwischen App und Backend: jede Methode der HttpApi ruft genau die Route auf, die in api-routes.json steht.
 * Das Backend prüft in ApiRouteContractTests, dass es jede dieser Routen gibt. Eine umbenannte oder vergessene Route
 * fällt so in einem der beiden Testläufe auf, nicht erst auf dem Handy.
 */
const FILE = path.join(__dirname, 'api-routes.json');
const ID = 'ID';

async function recordRoutes(): Promise<string[]> {
  const seen = new Set<string>();
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const p = new URL(url).pathname.replace(new RegExp(`/${ID}(?=/|$)`, 'g'), '/{id}');
    seen.add(`${init.method} ${p}`);
    return new Response(JSON.stringify({ id: 'x' }), { status: 200 });
  }) as unknown as typeof fetch;
  const api = createHttpApi({ baseUrl: 'https://api.test', getToken: () => 't' });
  const call = async (group: Record<string, unknown>) => {
    for (const [name, fn] of Object.entries(group)) {
      if (typeof fn !== 'function' || ['imageUrl', 'prayerTimes', 'specialDays'].includes(name)) continue;
      await (fn as (...a: unknown[]) => Promise<unknown>)(ID, ID, ID);
    }
  };
  await call(api as unknown as Record<string, unknown>);
  await call((api as Api).admin as unknown as Record<string, unknown>);
  // Bilder lädt die Bildkomponente direkt über die Adresse.
  seen.add(`GET ${new URL(api.imageUrl(ID)!).pathname.replace(`/${ID}`, '/{id}')}`);
  return [...seen].sort();
}

it('HttpApi ruft genau die Routen aus api-routes.json auf', async () => {
  const routes = await recordRoutes();
  if (process.env.UPDATE_API_ROUTES) fs.writeFileSync(FILE, JSON.stringify(routes, null, 2) + '\n');
  // Neue Route in der App: mit UPDATE_API_ROUTES=1 npm test neu schreiben, dann prüft das Backend sie mit.
  expect(routes).toEqual(JSON.parse(fs.readFileSync(FILE, 'utf8')));
});
