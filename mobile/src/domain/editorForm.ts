import { tr } from '../i18n/lang';
import { isWebUrl, parseYoutube } from './rich';
import { berlinParts } from './time';

/**
 * Hilfen für die Eingabeformulare der Verwaltung (README Abschnitt 6, „Formulare auf dem Handy“).
 * Ohne UI, damit sie getestet werden können.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Datum beim Tippen formatieren: „19122026“ wird „19.12.2026“. Wer selbst Punkte an anderer Stelle
 * tippt (zum Beispiel „1.5.2027“), behält seine Eingabe; die Prüfung beim Speichern bleibt `parseDateInput`.
 */
export function autoFormatDate(input: string): string {
  const raw = input.replace(/\s/g, '');
  if (!/^[\d.]*$/.test(raw)) return input;
  const dots = [...raw].map((c, i) => (c === '.' ? i : -1)).filter((i) => i >= 0);
  if (dots.some((i) => i !== 2 && i !== 5)) return input;
  const digits = raw.replace(/\./g, '').slice(0, 8);
  let out = digits.slice(0, 2);
  if (digits.length > 2) out += `.${digits.slice(2, 4)}`;
  if (digits.length > 4) out += `.${digits.slice(4)}`;
  // Ein selbst getippter Punkt an der richtigen Stelle bleibt stehen.
  if (raw.endsWith('.') && (digits.length === 2 || digits.length === 4)) out += '.';
  return out;
}

/** Uhrzeit beim Tippen formatieren: „1930“ wird „19:30“, „19.30“ wird „19:30“, „9:5“ bleibt bis zum Speichern. */
export function autoFormatTime(input: string): string {
  const raw = input.replace(/\s/g, '').replace('.', ':');
  if (!/^[\d:]*$/.test(raw)) return input;
  const colon = raw.indexOf(':');
  if (colon >= 0) {
    if (raw.indexOf(':', colon + 1) >= 0 || colon > 2) return input;
    return raw.slice(0, colon + 3);
  }
  const digits = raw.slice(0, 4);
  // „930“ ist 9:30; „193“ wird gerade zu 19:3x getippt.
  if (digits.length === 3 && Number(digits[0]) > 2) return `${digits[0]}:${digits.slice(1)}`;
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

/** Datum als „TT.MM.JJJJ“ in Berliner Zeit. */
const dateText = (ms: number) => { const p = berlinParts(ms); return `${pad(p.day)}.${pad(p.month0 + 1)}.${p.year}`; };
const DAY = 24 * 60 * 60 * 1000;

/**
 * Schnellwahl unter dem Datumsfeld: Heute, Morgen und die nächsten Tage, an denen in der Gemeinde
 * meist etwas ist (Freitag, Samstag, Sonntag). Doppelte Tage fallen weg.
 */
export function quickDates(now: number = Date.now()): { label: string; value: string }[] {
  const today = berlinParts(now).weekday; // 0 = Sonntag
  const out: { label: string; value: string }[] = [
    { label: tr('Heute'), value: dateText(now) },
    { label: tr('Morgen'), value: dateText(now + DAY) },
  ];
  const names: Record<number, string> = { 5: tr('Freitag'), 6: tr('Samstag'), 0: tr('Sonntag') };
  for (const wd of [5, 6, 0]) {
    const ahead = (wd - today + 7) % 7;
    if (ahead < 2) continue; // heute oder morgen steht schon da
    out.push({ label: names[wd], value: dateText(now + ahead * DAY) });
  }
  return out;
}

export type PastedUrl = { kind: 'youtube'; id: string; url: string } | { kind: 'link'; url: string; title: string };

/** Beschriftung für einen eingefügten Link aus der Adresse: „www.dmzberlin.de/spende“ wird „dmzberlin.de“. */
export function hostLabel(url: string): string {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url.trim());
  return m ? m[1].replace(/^www\./i, '').toLowerCase() : url.trim();
}

/**
 * Ein eingefügter Text wird erkannt: YouTube-Links landen beim Video, andere Web-Adressen als Link.
 * Ohne „https://“ wird es ergänzt, wenn es wie eine Adresse aussieht („dmzberlin.de/spende“).
 */
export function classifyPastedUrl(text: string | null | undefined): PastedUrl | null {
  let v = (text ?? '').trim();
  if (!v || /\s/.test(v)) return null;
  if (!/^https?:\/\//i.test(v) && /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(v)) v = `https://${v}`;
  const yt = /^https?:\/\//i.test(v) ? parseYoutube(v) : null;
  if (yt) return { kind: 'youtube', id: yt, url: v };
  if (!isWebUrl(v)) return null;
  return { kind: 'link', url: v, title: hostLabel(v) };
}

/** Kurzfassung eines eingeklappten Abschnitts: „Bild · 2 Links · Video“ oder „Noch nichts hinzugefügt“. */
export function mediaSummary(m: { imageId: string | null; links: { url?: string | null; title?: string | null }[]; youtube: string }): string {
  const links = m.links.filter((l) => (l.url ?? '').trim()).length;
  const parts = [
    m.imageId ? tr('Bild') : null,
    links === 1 ? tr('1 Link') : links > 1 ? tr('{0} Links', links) : null,
    m.youtube.trim() ? tr('Video') : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : tr('Noch nichts hinzugefügt');
}

/** Kurzfassung des ausführlichen Textes: Anzahl Wörter oder „Leer“. */
export function detailsSummary(details: string): string {
  const words = details.trim() ? details.trim().split(/\s+/).length : 0;
  if (!words) return tr('Leer');
  return words === 1 ? tr('1 Wort') : tr('{0} Wörter', words);
}

/**
 * Markdown-Schnipsel an der Cursorstelle einsetzen (statt immer ans Ende). Liefert den neuen Text und
 * wohin der Cursor danach soll. Zeilenbefehle (Überschrift, Liste, Zitat) beginnen eine neue Zeile.
 */
export function insertSnippet(text: string, sel: { start: number; end: number }, snippet: { before: string; after?: string; placeholder?: string; line?: boolean }): { text: string; cursor: { start: number; end: number } } {
  const start = Math.max(0, Math.min(sel.start, text.length));
  const end = Math.max(start, Math.min(sel.end, text.length));
  const selected = text.slice(start, end);
  const inner = selected || snippet.placeholder || '';
  const needsBreak = snippet.line && start > 0 && text[start - 1] !== '\n';
  const prefix = (needsBreak ? '\n' : '') + snippet.before;
  // Zeilenbefehle vor vorhandenem Text bekommen auch dahinter einen Umbruch, sonst klebt der Text an der Überschrift.
  const trailing = snippet.line && end < text.length && text[end] !== '\n' ? '\n' : '';
  const insert = prefix + inner + (snippet.after ?? '') + trailing;
  const next = text.slice(0, start) + insert + text.slice(end);
  const innerStart = start + prefix.length;
  return { text: next, cursor: { start: innerStart, end: innerStart + inner.length } };
}

/** Orte der letzten Termine als Schnellwahl, neueste zuerst, ohne Doppelte (Groß/Klein egal), höchstens `max`. */
export function recentPlaces(posts: { kind: string; place: string | null; publishedAt: string }[], max = 3): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of [...posts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))) {
    const v = (p.place ?? '').trim();
    if (p.kind !== 'event' || !v || seen.has(v.toLowerCase())) continue;
    seen.add(v.toLowerCase()); out.push(v);
    if (out.length >= max) break;
  }
  return out;
}
