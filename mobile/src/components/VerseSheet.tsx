import React from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { verseTranslations } from '../data/quranApi';
import { useQuranSettings } from '../data/quranSettings';
import { useLoad } from '../data/useLoad';
import { cleanTranslation } from '../domain/duas';
import { parseRef, SURAHS } from '../domain/quran';
import { fontFamily, translationInfo } from '../domain/quranSettings';
import { getLang, tr } from '../i18n/lang';
import { space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { ErrorState, Text } from './ui';

/** Quelle eines Verses in Worten: „Sure 2 (Al-Baqara), Vers 183“; auf Arabisch mit dem arabischen Surennamen. */
export const verseSource = (ref: string) => {
  const r = parseRef(ref);
  return r ? tr('Sure {0} ({1}), Vers {2}', r.surah, SURAHS[r.surah - 1][getLang() === 'ar' ? 'ar' : 'tr'], r.ayah) : ref;
};

function Translation({ verseKey, translationId }: { verseKey: string; translationId: string }) {
  const { colors } = useTheme();
  const q = useLoad(() => verseTranslations([verseKey], translationId), [verseKey, translationId]);
  if (q.error && !q.data) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (!q.data) return <ActivityIndicator color={colors.brand} />;
  return (
    <View style={{ gap: 4 }}>
      <Text v="bodyLg">{cleanTranslation(q.data[verseKey] ?? '')}</Text>
      <Text v="caption" color={colors.muted}>{tr('{0}, über Quran.com', translationInfo(translationId).credit)}</Text>
    </View>
  );
}

/** Ein Vers mit Quelle und Übersetzung (Auswahl der Übersetzung und Schrift wie in den Leseeinstellungen). */
export function VerseSheet({ verseKey, onClose }: { verseKey: string | null; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useQuranSettings();
  const r = verseKey ? parseRef(verseKey) : null;
  return (
    <Modal visible={!!r} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel={tr('Schließen')} style={{ flex: 1 }} onPress={onClose} />
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: insets.bottom + space.md, maxHeight: '85%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm }}>
            <Text v="h3" accessibilityRole="header" style={{ flex: 1 }}>{verseKey ? verseSource(verseKey) : ''}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Schließen')} onPress={onClose} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md }}>
            {r ? <Text style={{ fontFamily: fontFamily(settings.font), fontSize: settings.size * 0.85, lineHeight: settings.size * 1.7, textAlign: 'right', writingDirection: 'rtl' }}>{SURAHS[r.surah - 1].v[r.ayah - 1]}</Text> : null}
            {verseKey && settings.translation !== '0' ? <Translation verseKey={verseKey} translationId={settings.translation} />
              : <Text v="small" color={colors.muted}>Keine Übersetzung gewählt. Über „Aa“ lässt sich eine einstellen.</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
