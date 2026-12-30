import { useLang } from '../i18n';
import { translationInfo } from '../domain/quranSettings';
import { verseKeysWithNeighbours, verseTranslationIds, wholeVerseTranslation } from '../domain/verseOfDay';
import { verseTranslations } from './quranApi';
import { useQuranSettings } from './quranSettings';
import { LoadState, useLoad } from './useLoad';

export type VerseTranslation = { text: string; credit: string } | null;

/** Übersetzung eines ganzen Verses für die App-Sprache; null auf Arabisch oder wenn keine Übersetzung den Vers allein wiedergibt. */
export function useVerseTranslation(ref: string | null): LoadState<VerseTranslation> {
  const lang = useLang();
  const { translation } = useQuranSettings();
  return useLoad<VerseTranslation>(async () => {
    if (!ref) return null;
    const keys = verseKeysWithNeighbours(ref);
    for (const id of verseTranslationIds(lang, translation)) {
      const text = wholeVerseTranslation(ref, await verseTranslations(keys, id));
      if (text) return { text, credit: translationInfo(id).credit };
    }
    return null;
  }, [ref, lang, translation]);
}
