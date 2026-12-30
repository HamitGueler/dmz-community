import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { updateQuranSettings, useQuranSettings } from '../data/quranSettings';
import { quranCredits } from '../domain/quran';
import { fontFamily, FONT_SIZES, QURAN_FONTS, QuranFont, RECITERS, stepSize, TRANSLATIONS } from '../domain/quranSettings';
import { tr } from '../i18n/lang';
import { radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { useQuranFonts } from './quranFonts';
import { Button, Select, Switch, Text } from './ui';

/** Blatt von unten mit Titel und Schließen-Knopf (Leseeinstellungen, Versdetails). */
export function BottomSheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel={tr('Schließen')} style={{ flex: 1 }} onPress={onClose} />
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: insets.bottom + space.md, maxHeight: '85%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm }}>
            <Text v="h3" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Schließen')} onPress={onClose} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Gemeinsame Leseeinstellungen für Koran und Bittgebete: Schrift, Größe, Übersetzung, Rezitator (README, Abschnitt 14). */
export function ReadingSettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const settings = useQuranSettings();
  const fonts = useQuranFonts();
  return (
    <BottomSheet visible={visible} title={tr('Leseeinstellungen')} onClose={onClose}>
      <Text v="small" color={colors.muted}>{tr('Gilt für Koran und Bittgebete.')}</Text>
      <Select<QuranFont> label={tr('Schriftstil')} value={settings.font} onChange={(font) => updateQuranSettings({ font })} options={QURAN_FONTS.map((f) => ({ value: f.value, label: f.label }))} />
      <View style={{ gap: 6 }}>
        <Text v="small" color={colors.muted} style={{ fontWeight: '600' }}>{tr('Schriftgröße')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Button label="A−" kind="outline" accessibilityLabel={tr('Schrift kleiner')} disabled={settings.size <= FONT_SIZES[0]} onPress={() => updateQuranSettings({ size: stepSize(settings.size, -1) })} />
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: Math.round(FONT_SIZES[FONT_SIZES.length - 1] * 1.7) }}>
            {fonts.ready ? (
              <Text accessibilityLabel={tr('Vorschau der Schrift')} style={{ textAlign: 'center', fontFamily: fontFamily(settings.font), fontSize: settings.size, lineHeight: Math.round(settings.size * 1.7) }}>بِسْمِ ٱللَّهِ</Text>
            ) : <ActivityIndicator color={colors.brand} accessibilityLabel={tr('Schriften werden geladen')} />}
          </View>
          <Button label="A+" kind="outline" accessibilityLabel={tr('Schrift größer')} disabled={settings.size >= FONT_SIZES[FONT_SIZES.length - 1]} onPress={() => updateQuranSettings({ size: stepSize(settings.size, 1) })} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '600' }}>{tr('„Allah“ rot hervorheben')}</Text>
          <Text v="caption" color={colors.muted}>{tr('In der Seitenansicht des Korans, wie in türkischen Mushaf-Drucken.')}</Text>
        </View>
        <Switch label={tr('„Allah“ rot hervorheben')} value={settings.redAllah} onChange={(redAllah) => updateQuranSettings({ redAllah })} />
      </View>
      <Select label={tr('Übersetzung')} value={settings.translation} onChange={(translation) => updateQuranSettings({ translation })}
        options={TRANSLATIONS.map((t) => ({ value: t.value, label: t.label }))} />
      <Select label={tr('Rezitator')} value={settings.reciter} onChange={(reciter) => updateQuranSettings({ reciter })} options={RECITERS} />
      <Text v="caption" color={colors.muted}>{quranCredits} {tr('Übersetzungen und Rezitationen werden von Quran.com geladen und bleiben danach auf dem Gerät gespeichert.')} {tr('Schriften: SIL Open Font License.')}</Text>
    </BottomSheet>
  );
}

/** „Aa“-Knopf, öffnet die Leseeinstellungen. `header` für den dunklen Kopfbereich, `card` für hellen Grund. */
export function ReadingSettingsButton({ tone = 'header' }: { tone?: 'header' | 'card' }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const onHeader = tone === 'header';
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Leseeinstellungen: Schrift, Größe, Übersetzung, Rezitator')} onPress={() => setOpen(true)}
        style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md,
          backgroundColor: onHeader ? colors.headerGlass : colors.tint, borderWidth: onHeader ? 0 : 1, borderColor: colors.tintBorder }}>
        <Text v="h2" color={onHeader ? colors.accent : colors.tintInk}>Aa</Text>
      </Pressable>
      <ReadingSettingsSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
