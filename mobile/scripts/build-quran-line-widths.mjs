#!/usr/bin/env node
// Nach build-quran-lines.mjs auszuführen. Baut assets/data/quran-line-widths.json aus assets/data/quran-lines.json (README, Abschnitt 14):
// Breite jeder Mushaf-Zeile in em, je Schrift. Kopf- und Bismillah-Zeilen haben 0.
//
// Wozu: Die Seitenansicht nutzt auf allen 604 Seiten dieselbe Schriftgröße (vorher je Seite eine eigene,
// was beim Blättern zwischen Suren und Juz unruhig wirkte). Nur einzelne überbreite Zeilen werden etwas
// kleiner gesetzt; dafür braucht die App die Breite jeder Zeile, nicht nur die breiteste je Seite.
//
// Außerdem: Versendmarken am Zeilenanfang wandern ans Ende der vorigen Zeile (siehe unten).
//
// Messung wie in build-quran-lines.mjs: Wörter mit Leerzeichen über fontkit gesetzt (Ligaturen, Kerning),
// je Versendmarke 1 em plus ein Leerzeichen. Wortzuordnung und Seitengrenzen bleiben unverändert.
//
// Aufruf (im Ordner mobile/):
//   npm i --prefix /tmp/claude-0/fk fontkit     # einmalig
//   node scripts/build-quran-line-widths.mjs

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONTKIT = process.env.FONTKIT_PREFIX || '/tmp/claude-0/fk';
const req = createRequire(path.join(FONTKIT, 'package.json'));
const fontkit = req('fontkit');

const QURAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/quran-ar.json'), 'utf8'));
const LINES = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/quran-lines.json'), 'utf8'));
// Wie domain/quran.ts: offenes Tanwin auf U+08F0–08F2 umstellen, damit die Breite zur Anzeige passt.
const OPEN = { 'ٗ': 'ࣰ', 'ٞ': 'ࣱ', 'ٖ': 'ࣲ' };
const ours = (s, a) => QURAN[s - 1].v[a - 1].replace(/[ٖٗٞ]/g, (c) => OPEN[c]).split(' ').filter(Boolean);

const FONTS = {
  amiriQuran: '@expo-google-fonts/amiri-quran/400Regular/AmiriQuran_400Regular.ttf',
  amiri: '@expo-google-fonts/amiri/400Regular/Amiri_400Regular.ttf',
  scheherazade: '@expo-google-fonts/scheherazade-new/400Regular/ScheherazadeNew_400Regular.ttf',
  naskh: '@expo-google-fonts/noto-naskh-arabic/400Regular/NotoNaskhArabic_400Regular.ttf',
};

// Versendmarken am Zeilenanfang (in den V1-Daten rund 570 Zeilen) an das Ende der vorigen Zeile derselben Seite holen,
// wie in den gewohnten Drucken (auch im türkischen Hafız-Osman-Mushaf beginnt keine Zeile mit einer Versnummer).
// Idempotent: Nach dem ersten Lauf gibt es solche Zeilen nur noch am Seitenanfang (bleiben, Seitengrenzen ändern sich nicht).
let moved = 0, kept = 0;
for (const page of LINES) {
  for (let i = 0; i < page.length; i++) {
    const line = page[i];
    if (typeof line === 'string') continue;
    const at = line[0] === 0 ? 1 : 0;
    const seg = line[at];
    if (!seg || seg[2] <= seg[3]) continue; // erstes Segment hat Wörter
    let j = i - 1;
    while (j >= 0 && typeof page[j] === 'string') j--;
    const prev = j >= 0 ? page[j] : null;
    const last = prev ? prev[prev.length - 1] : null;
    if (!last || last === 0 || last[0] !== seg[0] || last[1] !== seg[1] || last[4]) { kept++; continue; }
    last[4] = 1;
    line.splice(at, 1);
    moved++;
  }
}
console.log(`Versendmarken vom Zeilenanfang in die vorige Zeile geholt: ${moved}, am Seitenanfang belassen: ${kept}`);
const empty = LINES.flatMap((page, p) => page.map((l, i) => (typeof l !== 'string' && l.filter((x) => x !== 0).length === 0 ? `${p + 1}:${i + 1}` : null)).filter(Boolean));
if (empty.length) throw new Error(`leere Zeilen nach dem Verschieben: ${empty.join(' ')}`);
fs.writeFileSync(path.join(ROOT, 'assets/data/quran-lines.json'), JSON.stringify(LINES));

const out = {};
for (const [k, rel] of Object.entries(FONTS)) {
  const font = fontkit.openSync(path.join(ROOT, 'node_modules', rel));
  const em = font.unitsPerEm;
  const cache = new Map();
  const w = (t) => { if (!cache.has(t)) cache.set(t, font.layout(t).advanceWidth / em); return cache.get(t); };
  const space = w(' ');
  out[k] = LINES.map((page) => page.map((line) => {
    if (typeof line === 'string') return 0;
    const toks = []; let ends = 0;
    for (const seg of line) {
      if (seg === 0) continue;
      const [s, a, f, t, e] = seg;
      const ws = ours(s, a);
      for (let i = f; i <= t; i++) toks.push(ws[i]);
      ends += e;
    }
    const text = toks.join(' ');
    const width = (text ? w(text) : 0) + ends * (1 + space) + (ends && !text ? -space : 0);
    return Math.round(width * 100) / 100;
  }));
  const body = out[k].slice(2).flat().filter((x) => x > 0).sort((a, b) => a - b);
  const q = (p) => body[Math.floor(body.length * p)];
  console.log(`${k}: Zeilen ${body.length}, Median ${q(0.5)} em, 90 % ${q(0.9)}, 97 % ${q(0.97)}, max ${body[body.length - 1]}`);
}
fs.writeFileSync(path.join(ROOT, 'assets/data/quran-line-widths.json'), JSON.stringify(out));
