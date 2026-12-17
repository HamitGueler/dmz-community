#!/usr/bin/env node
// Baut assets/data/quran-lines.json (Zeilen des 15-zeiligen Medina-Mushaf, 604 Seiten)
// (assets/data/quran-line-widths.json kommt aus build-quran-line-widths.mjs).
//
// Quelle der Zeilen: Quran.com-Schnittstelle v4, `verses/by_page/{p}`, Wortfeld `line_number`.
// Mushaf-Wahl: Die öffentliche v4-Schnittstelle ignoriert den Parameter `mushaf` (1, 2 und 5
// liefern auf allen geprüften Seiten 1, 2, 3, 50, 77, 106, 187, 300, 604 identische Daten).
// `line_number` ist dort für alle 83 665 Einträge gleich `line_v1` und `page_number` gleich
// `v1_page`, also das Layout des King-Fahd-Drucks von 1405 H (QCF V1, Mushaf-ID 2) – der klassische
// 15-zeilige Madani-Druck, dessen Seitengrenzen auch quran-pages.json nutzt (geprüft). `line_v2`
// (Druck 1421 H) hat andere Seitengrenzen (361 Wörter auf anderer Seite) und passt deshalb nicht.
// Mit Kopf- und Bismillah-Zeilen hat jede Seite außer 1 und 2 genau 15 Zeilen. Wir fragen
// `mushaf=2` an und lesen ausdrücklich `line_v1`/`v1_page`, damit sich nichts ändert, falls die
// Schnittstelle den Parameter später auswertet.
//
// Die Wörter selbst kommen aus unserem gebündelten Text (assets/data/quran-ar.json), nicht von
// der Schnittstelle; von dort stammt nur die Zuordnung Wort -> Zeile.
//
// Format quran-lines.json: Array mit 604 Seiten, je Seite die Zeilen in Reihenfolge. Eine Zeile ist
// "h<Sure>" (Surenkopf), "b" (Bismillah) oder ein Array von Segmenten
// [Sure, Vers, vonWort, bisWort, endetVers(0|1)] (Wortindizes in unsere Leerzeichen-Tokens, 0-basiert,
// inklusive). Führende 0 = kurze Zeile (mittig setzen). vonWort > bisWort: nur die Versendmarke
// (in den V1-Daten beginnen rund 570 Zeilen mit der Endmarke des vorigen Verses).
//
// Aufruf (im Ordner mobile/):
//   npm i --prefix /tmp/claude-0/fk fontkit     # einmalig, nur für die Breitenmessung
//   node scripts/build-quran-lines.mjs
//   node scripts/build-quran-line-widths.mjs   # Versendmarken am Zeilenanfang nachziehen, Breiten je Zeile
// Rohantworten werden unter /tmp/claude-0/qlines-cache zwischengespeichert (QLINES_CACHE).

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = process.env.QLINES_CACHE || '/tmp/claude-0/qlines-cache';
const FONTKIT = process.env.FONTKIT_PREFIX || '/tmp/claude-0/fk';
const PAGES = 604;
const MUSHAF = 2;

const QURAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/quran-ar.json'), 'utf8'));
const FIRST = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/quran-pages.json'), 'utf8'));
const ours = (s, a) => QURAN[s - 1].v[a - 1].split(' ').filter(Boolean);

// ---------- Laden (höflich: 4 parallel, Wiederholung bei Fehlern, Zwischenspeicher) ----------
fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchPage(p) {
  const file = path.join(CACHE, `v1-${p}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const url = `https://api.quran.com/api/v4/verses/by_page/${p}?words=true&word_fields=line_number,line_v1,v1_page,text_uthmani&per_page=300&mushaf=${MUSHAF}`;
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!Array.isArray(json.verses) || json.verses.length === 0) throw new Error('leer');
      if (json.verses.some((v) => v.words.some((w) => !w.line_v1 || !w.v1_page))) throw new Error('line_v1/v1_page fehlt');
      fs.writeFileSync(file, JSON.stringify(json));
      return json;
    } catch (e) {
      if (i >= 6) throw new Error(`Seite ${p}: ${e.message}`);
      await sleep(1000 * i);
    }
  }
}
async function fetchAll() {
  const out = new Array(PAGES);
  let next = 1;
  const worker = async () => { while (next <= PAGES) { const p = next++; out[p - 1] = await fetchPage(p); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out;
}

// ---------- Wortabgleich ----------
// Unsere Tokens (Leerzeichen-getrennt) und die API-Wörter stimmen fast immer 1:1 überein.
// Ausnahmen (9 Verse) sind abweichende Getrennt-/Zusammenschreibung:
//  - API fasst zwei unserer Tokens zu einem Wort (z. B. „بَعْدَ مَا“, „إِلْ يَاسِينَ“): API-Wort in
//    Teile zerlegen; reine Zeichen-Teile ohne Grundbuchstaben (Pausenzeichen ۚ ۖ, ۞) hängen am vorigen.
//  - Wir schreiben zusammen, was die API trennt (z. B. „مَالِيَ“ = „مَا لِىَ“, „لَّوۡمَا“):
//    Zuordnung über den Anteil der Grundbuchstaben; unser Token nimmt die Zeile seines ersten Teils.
const LETTER = /[ء-يٱ-ۓۺ-ۼ]/g;
const letters = (t) => (t.match(LETTER) || []).length;
const isMarkOnly = (t) => letters(t) === 0;
function pieces(apiWords) {
  const out = [];
  for (const w of apiWords) {
    for (const part of w.text_uthmani.split(/\s+/).filter(Boolean)) {
      if (isMarkOnly(part) && out.length) continue;
      out.push({ text: part, line: w.line_v1 });
    }
  }
  return out;
}
/** Zeile je unserem Token; null, wenn keine sichere Zuordnung möglich ist. */
function tokenLines(our, apiWords) {
  if (our.length === apiWords.length) { stats.equal++; return apiWords.map((w) => w.line_v1); }
  const ps = pieces(apiWords);
  if (ps.length === our.length) { stats.split++; return ps.map((x) => x.line); }
  // Anteil der Grundbuchstaben: Mitte jedes Teils fällt in genau ein Token
  const cum = []; let total = 0;
  for (const t of our) { total += letters(t); cum.push(total); }
  const pTotal = ps.reduce((n, x) => n + letters(x.text), 0);
  const res = new Array(our.length).fill(null);
  let acc = 0;
  for (const x of ps) {
    const mid = ((acc + letters(x.text) / 2) / pTotal) * total; acc += letters(x.text);
    const i = cum.findIndex((c) => mid <= c);
    if (res[i] === null) res[i] = x.line;
  }
  if (res.some((l) => l === null)) return null;
  stats.joined++; return res;
}

const stats = { verses: 0, equal: 0, split: 0, joined: 0, detail: [], mismatch: [], missing: [], moved: [] };

function build(pages) {
  const raw = [];
  const seen = new Set();
  for (let p = 1; p <= PAGES; p++) {
    const data = pages[p - 1];
    // Zeile -> Liste von Segmenten
    const lines = new Map();
    const firstLineOf = new Map(); // Sure -> erste Zeile ihres Verses 1 auf dieser Seite
    for (const v of data.verses) {
      const [s, a] = v.verse_key.split(':').map(Number);
      const bad = v.words.find((w) => (w.v1_page ?? w.page_number) !== p);
      if (bad) throw new Error(`Seite ${p}: ${v.verse_key} hat Wörter auf Seite ${bad.v1_page}`);
      const key = `${s}:${a}`;
      if (seen.has(key)) throw new Error(`doppelt ${key}`); seen.add(key);
      const our = ours(s, a);
      const apiWords = v.words.filter((w) => w.char_type_name === 'word');
      const end = v.words.find((w) => w.char_type_name === 'end');
      stats.verses++;
      const tl = tokenLines(our, apiWords);
      if (!tl) { stats.mismatch.push(`${key}: unsere ${our.length}, API ${apiWords.length}`); continue; }
      if (our.length !== apiWords.length) stats.detail.push(`${key} (${our.length}/${apiWords.length})`);
      const lineOf = (w) => w.line_v1;
      tl.forEach((ln, i) => {
        if (!lines.has(ln)) lines.set(ln, []);
        const segs = lines.get(ln);
        const last = segs[segs.length - 1];
        if (last && last[0] === s && last[1] === a && last[3] === i - 1) last[3] = i;
        else segs.push([s, a, i, i, 0]);
      });
      if (a === 1) firstLineOf.set(s, tl[0]);
      if (end) {
        const ln = lineOf(end);
        if (!lines.has(ln)) lines.set(ln, []);
        const segs = lines.get(ln);
        const last = segs[segs.length - 1];
        if (last && last[0] === s && last[1] === a) last[4] = 1;
        else segs.push([s, a, our.length, our.length - 1, 1]); // nur Endmarke auf der Zeile
      }
    }
    // Lücken vor Vers 1 füllen: unmittelbar davor Bismillah (nicht Sure 1 und 9), davor Surenkopf.
    // Beginnt Vers 1 in Zeile 2, steht der Kopf als Zeile 15 unten auf der Vorseite (so im Druck,
    // z. B. Seite 76/77); Zeile <= 0 heißt also: Vorseite.
    if (data.verses[0].verse_key !== FIRST[p - 1]) throw new Error(`Seite ${p}: beginnt mit ${data.verses[0].verse_key}, quran-pages.json sagt ${FIRST[p - 1]}`);
    const filled = new Map();
    for (const [s, first] of firstLineOf) {
      let ln = first - 1;
      if (s !== 1 && s !== 9) { filled.set(ln, 'b'); ln--; }
      filled.set(ln, `h${s}`);
    }
    raw.push({ lines, filled });
  }
  if (seen.size !== 6236) throw new Error(`nur ${seen.size} Verse`);
  raw.forEach(({ filled }, i) => {
    for (const [ln, v] of [...filled]) {
      if (ln > 0) continue;
      filled.delete(ln);
      if (i === 0) throw new Error('Kopf vor Seite 1');
      raw[i - 1].filled.set(15 + ln, v);
      stats.moved.push(`${i}:${15 + ln}=${v}`);
    }
  });
  return raw.map(({ lines, filled }, i) => {
    const p = i + 1;
    const page = [];
    const keys = [...lines.keys(), ...filled.keys()];
    const first = Math.min(...keys), last = Math.max(...keys);
    for (let ln = first; ln <= last; ln++) {
      if (lines.has(ln) && filled.has(ln)) throw new Error(`Seite ${p} Zeile ${ln}: Text und ${filled.get(ln)}`);
      if (lines.has(ln)) page.push(lines.get(ln));
      else if (filled.has(ln)) page.push(filled.get(ln));
      else { stats.missing.push(`${p}:${ln}`); page.push([]); }
    }
    return { page, first };
  });
}

// ---------- Breiten ----------
const FONTS = {
  amiriQuran: '@expo-google-fonts/amiri-quran/400Regular/AmiriQuran_400Regular.ttf',
  amiri: '@expo-google-fonts/amiri/400Regular/Amiri_400Regular.ttf',
  scheherazade: '@expo-google-fonts/scheherazade-new/400Regular/ScheherazadeNew_400Regular.ttf',
  naskh: '@expo-google-fonts/noto-naskh-arabic/400Regular/NotoNaskhArabic_400Regular.ttf',
};
function widths(pages) {
  const req = createRequire(path.join(FONTKIT, 'package.json'));
  const fontkit = req('fontkit');
  const out = {};
  const lineW = {};
  const metrics = {};
  for (const [k, rel] of Object.entries(FONTS)) {
    const font = fontkit.openSync(path.join(ROOT, 'node_modules', rel));
    const em = font.unitsPerEm;
    metrics[k] = { ascent: +(font.hhea.ascent / em).toFixed(3), descent: +(-font.hhea.descent / em).toFixed(3) };
    const cache = new Map();
    const w = (t) => { if (!cache.has(t)) cache.set(t, font.layout(t).advanceWidth / em); return cache.get(t); };
    const space = w(' ');
    lineW[k] = pages.map(({ page }) => page.map((line) => {
      if (typeof line === 'string') return 0;
      const toks = [];
      let ends = 0;
      for (const [s, a, f, t, e] of line) { const ws = ours(s, a); for (let i = f; i <= t; i++) toks.push(ws[i]); ends += e; }
      const text = toks.join(' ');
      return (text ? w(text) : 0) + ends * (1 + space) + (ends && !text ? -space : 0);
    }));
    out[k] = lineW[k].map((ls) => Math.round(Math.max(...ls) * 100) / 100);
  }
  return { out, metrics, lineW };
}

// ---------- Ausgabe und Prüfung ----------
function printPage(lines, p) {
  console.log(`--- Seite ${p} (${lines.length} Zeilen)`);
  lines.forEach((l, i) => {
    if (typeof l === 'string') console.log(`${i + 1}: [${l}]`);
    else console.log(`${i + 1}: ` + l.map(([s, a, f, t, e]) => ours(s, a).slice(f, t + 1).join(' ') + (e ? ` (${a})` : '')).join(' '));
  });
}

const pages = await fetchAll();
const built = build(pages);
const json = built.map((x) => x.page);
console.log(`Verse ${stats.verses}: 1:1 ${stats.equal}, API-Wort mit zwei Tokens ${stats.split}, zusammengeschriebene Tokens ${stats.joined}, unpassend ${stats.mismatch.length}`);
console.log('  abweichend (unsere/API):', stats.detail.join(', '));
stats.mismatch.slice(0, 20).forEach((m) => console.log('  ' + m));
if (stats.missing.length) console.log('Fehlende Zeilen:', stats.missing.join(' '));
if (stats.mismatch.length || stats.missing.length) process.exit(1);
const odd = json.map((l, i) => [i + 1, l.length]).filter(([p, n]) => n !== 15 && p > 2);
console.log('Seiten ohne 15 Zeilen (außer 1, 2):', odd.length ? JSON.stringify(odd) : 'keine');
console.log('Kopf unten auf der Vorseite:', stats.moved.join(' '));
console.log('Seite 1/2 beginnen bei Zeile', built[0].first, built[1].first);
for (const p of (process.env.QLINES_PRINT || '1,2,50,77,187,293,604').split(',').map(Number)) printPage(json[p - 1], p);

const { out, metrics, lineW } = widths(built);
// Kurze Zeile (im Druck mittig statt Blocksatz): deutlich schmaler als der Median der Textzeilen
// der Seite (Amiri Quran); Seiten 1 und 2 sind ganz mittig gesetzt. Markiert mit führender 0.
const SHORT = 0.7;
const hist = {}; const shortList = [];
json.forEach((page, i) => {
  const ws = lineW.amiriQuran[i];
  const text = ws.filter((x, j) => typeof page[j] !== 'string').sort((a, b) => a - b);
  const median = text[Math.floor(text.length / 2)];
  page.forEach((line, j) => {
    if (typeof line === 'string') return;
    const r = ws[j] / median;
    if (i >= 2) { const b = Math.min(12, Math.floor(r * 10)); hist[b] = (hist[b] || 0) + 1; }
    if (i < 2 || r < SHORT) { line.unshift(0); if (i >= 2) shortList.push(`${i + 1}:${j + 1}`); }
  });
});
console.log('Verhältnis Zeile/Median (Zehntel):', JSON.stringify(hist));
console.log(`kurze Zeilen (Seite 3-604): ${shortList.length}`, shortList.slice(0, 40).join(' '));
fs.writeFileSync(path.join(ROOT, 'assets/data/quran-lines.json'), JSON.stringify(json));
// Die Breiten je Zeile schreibt build-quran-line-widths.mjs (danach ausführen); hier dienen sie nur der Erkennung kurzer Zeilen.
for (const [k, arr] of Object.entries(out)) {
  const body = arr.slice(2);
  console.log(`${k}: Seiten 3-604 ${Math.min(...body)}–${Math.max(...body)} em, Seite 1/2 ${arr[0]}/${arr[1]}; hhea ${JSON.stringify(metrics[k])}`);
}
