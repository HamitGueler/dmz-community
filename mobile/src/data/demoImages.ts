import { Image, Platform } from 'react-native';
import { Asset } from 'expo-asset';

/**
 * Bilder der Beispielbeiträge im Demo-Modus (eigene Illustrationen, `assets/demo/`).
 * Im verbundenen Modus kommen Bilder vom Server (`/api/images/{id}`).
 */
const DEMO_IMAGES: Record<string, number> = {
  'demo-basar': require('../../assets/demo/basar.jpg'),
  'demo-kueche': require('../../assets/demo/kueche.jpg'),
  'demo-buch': require('../../assets/demo/buch.jpg'),
  'demo-raeume': require('../../assets/demo/raeume.jpg'),
  'demo-teppich': require('../../assets/demo/teppich.jpg'),
};

export function demoImageUrl(id: string): string | null {
  const mod = DEMO_IMAGES[id];
  if (mod === undefined) return null;
  if (Platform.OS === 'web') return Asset.fromModule(mod).uri;
  return Image.resolveAssetSource(mod)?.uri ?? null;
}
