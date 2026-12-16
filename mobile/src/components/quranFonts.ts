import { AmiriQuran_400Regular } from '@expo-google-fonts/amiri-quran';
import { NotoNaskhArabic_400Regular } from '@expo-google-fonts/noto-naskh-arabic';
import { ScheherazadeNew_400Regular } from '@expo-google-fonts/scheherazade-new';
import { useFonts } from 'expo-font';

/** Lädt die Koran-Schriften erst im Reiter Lesen (Amiri lädt App.tsx). Fehlt eine Schrift, bleibt `ready` trotzdem wahr und das System zeichnet Ersatz. */
export function useQuranFonts(): { ready: boolean; error: Error | null } {
  const [loaded, error] = useFonts({ AmiriQuran_400Regular, NotoNaskhArabic_400Regular, ScheherazadeNew_400Regular });
  return { ready: loaded || !!error, error: error ?? null };
}
