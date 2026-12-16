import { tr } from '../i18n/lang';
import { EMPTY_RICH, Rich, RichInput } from './types';

/** YouTube-ID aus einem Link (watch, youtu.be, shorts, embed) oder einer nackten ID; sonst null. Spiegelt das Backend. */
export function parseYoutube(input: string | null | undefined): string | null {
  const v = (input ?? '').trim();
  if (!v) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  const m = v.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/);
  return m ? m[1] : null;
}

export const youtubeUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
/** Vorschaubild, das YouTube zu jedem Video bereitstellt (480 × 360). */
export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** Nur http(s)-Links sind erlaubt. */
export const isWebUrl = (u: string | null | undefined) => !!u && /^https?:\/\/[^\s]+$/i.test(u.trim());

/** Demo-Modus: aus der Eingabe das Anzeigemodell bauen, wie es der Server liefert. */
export function richFromInput(r: RichInput | undefined): Rich {
  if (!r) return EMPTY_RICH;
  return {
    details: r.details?.trim() || null, imageId: r.imageId,
    links: r.links.filter((l) => isWebUrl(l.url)).map((l) => ({ title: l.title?.trim() || null, url: l.url!.trim() })),
    youtubeId: parseYoutube(r.youtube), repeatEveryDays: r.repeatEveryDays, nextRepeatAt: r.nextRepeatAt,
  };
}

/** Eingabe für die Bearbeitung aus dem gespeicherten Stand zurückgewinnen. */
export const inputFromRich = (r: Rich): RichInput => ({
  details: r.details, imageId: r.imageId, links: r.links, youtube: r.youtubeId ? youtubeUrl(r.youtubeId) : null,
  repeatEveryDays: r.repeatEveryDays, nextRepeatAt: r.nextRepeatAt,
});

/** Rhythmus in Worten: „jede Woche“, „alle 3 Wochen“, „alle 10 Tage“. */
export function repeatLabel(days: number | null): string {
  if (!days) return tr('Nicht wiederholen');
  if (days === 1) return tr('Jeden Tag');
  if (days === 7) return tr('Jede Woche');
  if (days % 7 === 0) return tr('Alle {0} Wochen', days / 7);
  return tr('Alle {0} Tage', days);
}
