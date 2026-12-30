// Web-Vorschau als Claude-Seite (README, Abschnitt 11): Export im Demo-Modus, danach relative Pfade und flache Schriftnamen.
// Aufruf im Ordner mobile/: node scripts/build-web-artifact.mjs   →   dist/artifact/
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const out = 'dist/artifact';
execFileSync('npx', ['expo', 'export', '--platform', 'web'], {
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_API_URL: '', EXPO_PUBLIC_SUPPORT_PROVIDER: 'demo', EXPO_PUBLIC_ISOLATED_PREVIEW: '1', WEB_BASE_URL: '', EXPO_NO_TELEMETRY: '1' },
});
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/assets`, { recursive: true });

const files = (dir) => readdirSync(dir, { withFileTypes: true, recursive: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
// Nur Schriften mitnehmen, die der Quelltext beim Namen nennt; die Pakete bringen alle Schnitte mit.
const source = files('src').map((f) => readFileSync(f, 'utf8')).join('\n');
const bundle = files('dist/_expo').find((f) => f.endsWith('.js'));
let js = readFileSync(bundle, 'utf8');
for (const f of files('dist/assets')) {
  const name = path.basename(f);
  if (f.endsWith('.ttf') && !source.includes(name.split('.')[0])) continue;
  const url = f.slice('dist'.length);
  if (!js.includes(`"${url}"`)) throw new Error(`Im Bündel nicht gefunden: ${url}`);
  js = js.replaceAll(`"${url}"`, `"assets/${name}"`);
  copyFileSync(f, `${out}/assets/${name}`);
}
writeFileSync(`${out}/app.js`, js);

const search = 'Vorschau einer Gemeinde-App fürs Handy mit Beispielbeiträgen: Neuigkeiten, Termine, Gebetszeiten, Koran, Bittgebete und Spendenaktionen. Man tippt sich über die untere Leiste durch die Bereiche. Dunkelblau und Beige, auf Deutsch, Türkisch und Arabisch.';
// Im Rahmen der Claude-Seite ist window.open gesperrt; ein angeklickter Link geht.
const open = `<script>window.open=function(u){var a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();return null};</script>`;
const html = readFileSync('dist/index.html', 'utf8')
  .replace(/(<title>.*?<\/title>)/, `$1\n    <meta name="claude:search" content="${search}" />`)
  .replace(/\s*<link rel="(icon|manifest|apple-touch-icon)"[^>]*>/g, '')
  .replace(/<script src="[^"]*" defer><\/script>/, `${open}\n  <script src="app.js" defer></script>`);
if (!html.includes('claude:search') || !html.includes('src="app.js"')) throw new Error('index.html hat eine unerwartete Form.');
writeFileSync(`${out}/index.html`, html);
console.log(`Fertig: ${out} (${files(out).length} Dateien)`);
