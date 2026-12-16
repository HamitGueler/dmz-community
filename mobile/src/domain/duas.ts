import { parseRef, SURAHS } from './quran';

/**
 * Bittgebete aus dem Koran, exakt zugeschnitten (README, Abschnitt 14).
 * Ein Abschnitt ist ein Vers oder ein Teil davon: `from`/`to` sind Wortnummern (ab 1, einschließlich) im mitgelieferten Uthmani-Text.
 * So beginnt jedes Gebet beim ersten Wort der Bitte (z. B. „Rabbana“) und nicht mitten im Erzähltext des Verses.
 */
export type DuaSegment = { ref: string; from?: number; to?: number };
export type Lang = 'de' | 'tr' | 'en';
export type Dua = { id: string; title: string; translit: string; segments: DuaSegment[]; end?: Partial<Record<Lang, string>> };

export const DUAS: Dua[] = [
  { id: 'dunya', title: 'Das Gute in dieser Welt und im Jenseits', translit: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina ʿadhaban-nar', segments: [{ ref: '2:201', from: 4 }] },
  { id: 'taqabbal', title: 'Bitte um Annahme', translit: 'Rabbana taqabbal minna innaka antas-samiʿul-ʿalim', segments: [{ ref: '2:127', from: 8 }] },
  { id: 'muslimayn', title: 'Hingabe für uns und unsere Nachkommen', translit: 'Rabbana wajʿalna muslimayni laka …', segments: [{ ref: '2:128' }] },
  { id: 'sabr', title: 'Geduld und Standhaftigkeit', translit: 'Rabbana afrigh ʿalayna sabran wa thabbit aqdamana …', segments: [{ ref: '2:250', from: 6 }] },
  { id: 'baqara-ende', title: 'Nachsicht und Vergebung (Ende von al-Baqara)', translit: 'Rabbana la tuʾakhidhna in nasina aw akhtaʾna …', segments: [{ ref: '2:286', from: 13 }] },
  { id: 'qulub', title: 'Standhaftigkeit des Herzens', translit: 'Rabbana la tuzigh qulubana baʿda idh hadaytana …', segments: [{ ref: '3:8' }] },
  { id: 'iman', title: 'Wir glauben, vergib uns', translit: 'Rabbana innana amanna faghfir lana dhunubana wa qina ʿadhaban-nar', segments: [{ ref: '3:16', from: 3 }] },
  { id: 'israf', title: 'Vergebung und festen Stand', translit: 'Rabbanaghfir lana dhunubana wa israfana fi amrina …', segments: [{ ref: '3:147', from: 7 }] },
  { id: 'abrar', title: 'Mit den Frommen sterben', translit: 'Rabbana innana samiʿna munadiyan … wa tawaffana maʿal-abrar', segments: [{ ref: '3:193' }, { ref: '3:194' }] },
  { id: 'adam', title: 'Reue (Gebet von Adam und Hawwa)', translit: 'Rabbana zalamna anfusana wa in lam taghfir lana …', segments: [{ ref: '7:23', from: 2 }] },
  { id: 'salah', title: 'Gebet verrichten, für Eltern und Gläubige', translit: 'Rabbijʿalni muqimas-salati wa min dhurriyyati …', segments: [{ ref: '14:40' }, { ref: '14:41' }] },
  { id: 'eltern', title: 'Für die Eltern', translit: 'Rabbir-hamhuma kama rabbayani saghira', segments: [{ ref: '17:24', from: 8 }] },
  { id: 'kahf', title: 'Barmherzigkeit und rechte Leitung', translit: 'Rabbana atina min ladunka rahmatan wa hayyiʾ lana min amrina rashada', segments: [{ ref: '18:10', from: 7 }] },
  { id: 'sadr', title: 'Erleichterung (Gebet von Musa)', translit: 'Rabbisch-rah li sadri, wa yassir li amri …', segments: [{ ref: '20:25', from: 2 }, { ref: '20:26' }, { ref: '20:27' }, { ref: '20:28' }], end: { tr: 'anlasınlar' } },
  { id: 'ilm', title: 'Mehr Wissen', translit: 'Rabbi zidni ʿilma', segments: [{ ref: '20:114', from: 15 }] },
  { id: 'yunus', title: 'Gebet von Yunus', translit: 'La ilaha illa anta subhanaka inni kuntu minaz-zalimin', segments: [{ ref: '21:87', from: 15 }] },
  { id: 'rahma', title: 'Vergebung und Erbarmen', translit: 'Rabbighfir warham wa anta khayrur-rahimin', segments: [{ ref: '23:118', from: 2 }] },
  { id: 'familie', title: 'Für Ehepartner und Kinder', translit: 'Rabbana hab lana min azwajina wa dhurriyyatina qurrata aʿyun …', segments: [{ ref: '25:74', from: 3 }] },
  { id: 'geschwister', title: 'Für die Geschwister im Glauben', translit: 'Rabbanaghfir lana wa li-ikhwaninal-ladhina sabaquna bil-iman …', segments: [{ ref: '59:10', from: 6 }] },
];

const words = (ref: string): string[] => { const r = parseRef(ref); if (!r) throw new Error(`Unbekannter Vers ${ref}`); return SURAHS[r.surah - 1].v[r.ayah - 1].split(' ').filter(Boolean); };

/** Arabischer Text eines Abschnitts, nur die Wörter der Bitte. */
export function segmentArabic(s: DuaSegment): string {
  const w = words(s.ref);
  return w.slice((s.from ?? 1) - 1, s.to ?? w.length).join(' ');
}
export const segmentIsPartial = (s: DuaSegment): boolean => (s.from ?? 1) > 1 || (s.to !== undefined && s.to < words(s.ref).length);

/** Quellenangabe, z. B. „Sure 2, Vers 201“ oder „Sure 20, Verse 25–28“. */
export function duaSource(d: Dua): string {
  const first = parseRef(d.segments[0].ref)!; const last = parseRef(d.segments[d.segments.length - 1].ref)!;
  const name = SURAHS[first.surah - 1].tr;
  return first.ayah === last.ayah ? `Sure ${first.surah} (${name}), Vers ${first.ayah}` : `Sure ${first.surah} (${name}), Verse ${first.ayah}–${last.ayah}`;
}

/** Buchstaben ohne Vokalzeichen, für Prüfungen des Zuschnitts. */
export const bareArabic = (s: string): string => s.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '').replace(/ٱ/g, 'ا');

// ---------- Übersetzung zuschneiden ----------

/** Anfänge einer Bitte in den angebotenen Übersetzungen (groß/klein beachtet). */
const START: Record<Lang, string[]> = {
  de: ['O mein Herr', 'Mein Herr', 'O unser Herr', 'Unser Herr', 'Es gibt keinen Gott', 'Es ist kein Gott'],
  tr: ['Ey Rabbimiz', 'Ey Rabbim', 'Rabbimiz', 'Rabbim', 'Senden başka'],
  en: ['Our Lord', 'My Lord', 'There is no deity'],
};
const QUOTES = '"„“”«»';

/** HTML der Schnittstelle (Fußnoten, Tags, Entitäten) zu reinem Text. */
export function cleanTranslation(html: string): string {
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '’').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

const firstMarker = (text: string, lang: Lang): number => {
  let best = -1;
  for (const m of START[lang]) { const i = text.indexOf(m); if (i >= 0 && (best < 0 || i < best)) best = i; }
  return best;
};
const trimQuotes = (s: string): string => {
  let t = s.trim();
  while (t && QUOTES.includes(t[0])) t = t.slice(1).trim();
  t = t.replace(/["„“”«»]+([.!?,;]*)$/, '$1').trim(); // auch „… al“.“
  return t;
};

/**
 * Schneidet die Übersetzung eines Verses auf die Bitte zu.
 * - Der Text startet bei „Unser Herr“, „Rabbimiz“, „Our Lord“ usw. (auch bei ganzen Versen, z. B. „[Who say], "Our Lord …“).
 * - Folgt nach dem letzten Anführungszeichen noch Erzähltext ohne neue Bitte („… diyenler vardır“), fällt er weg.
 * - `end`: optionales Schlusswort für Übersetzungen, die mehrere Verse zusammenfassen.
 * `exact: false` heißt: Die Bitte beginnt mitten im Vers, der Anfang wurde aber nicht gefunden; es wird die ganze Versübersetzung gezeigt.
 */
export function cutTranslation(html: string, lang: Lang, partialStart: boolean, end?: string): { text: string; exact: boolean } {
  let t = cleanTranslation(html);
  let exact = true;
  const i = firstMarker(t, lang);
  if (i >= 0) t = t.slice(i); else if (partialStart) exact = false;
  if (end) { const j = t.indexOf(end); if (j >= 0) t = t.slice(0, j + end.length) + '.'; }
  let last = -1;
  for (let k = t.length - 1; k >= 0; k--) if (QUOTES.includes(t[k])) { last = k; break; }
  if (last > 0) {
    const tail = t.slice(last + 1);
    if (tail.replace(/[\s.,;:!?]/g, '') && firstMarker(tail, lang) < 0) t = t.slice(0, last);
  }
  return { text: trimQuotes(t), exact };
}
