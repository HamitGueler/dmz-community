import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { hijriText } from '../domain/hijri';
import { verseText } from '../domain/quran';
import { SpecialDay } from '../domain/types';
import { tr } from '../i18n/lang';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { Text } from './ui';
import { VerseSheet, verseSource } from './VerseSheet';

const KIND_LABEL = { fasten: 'Fasten', fest: 'Fest', nacht: 'Besondere Nacht', info: 'Hinweis' } as const;

/**
 * Besonderer Tag als Karte: Datum (auch Hijri), Bedeutung, ein motivierender Satz und ein passender Vers.
 * Der Vers ist eine Auswahl der App zum Thema des Tages (keine Vorschrift); Antippen zeigt Übersetzung und Quelle.
 */
export function SpecialDayCard({ day, when }: { day: SpecialDay; when: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [y, m, d] = day.date.split('-').map(Number);
  const ar = day.verse ? verseText(day.verse) : null;
  return (
    <View style={{ backgroundColor: colors.header, borderRadius: radius.xl, padding: space.lg, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="calendar" size={16} color={colors.accent} stroke={2} />
        <Text v="label" color={colors.accent}>{tr(when)} · {tr(KIND_LABEL[day.kind])}</Text>
        <Text v="caption" color={colors.onHeaderSoft} style={{ marginLeft: 'auto' }}>{hijriText(y, m, d)}</Text>
      </View>
      <Text v="h1" color="#FFFFFF" accessibilityRole="header">{day.title}</Text>
      <Text v="body" color={colors.onHeaderSoft}>{day.hint}</Text>
      {day.message ? <Text v="body" color="#FFFFFF" style={{ fontStyle: 'italic' }}>{day.message}</Text> : null}
      {ar && day.verse ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${tr('Vers zum Tag')}: ${verseSource(day.verse)}. ${tr('Antippen für die Übersetzung')}`} onPress={() => setOpen(true)}
          style={{ backgroundColor: colors.headerGlass, borderRadius: radius.lg, padding: space.md, gap: 6, minHeight: 48 }}>
          <Text arabic color={colors.accent} style={{ fontSize: 24, lineHeight: 42, textAlign: 'right', writingDirection: 'rtl' }} numberOfLines={3}>{ar}</Text>
          <Text v="caption" color={colors.onHeaderSoft}>{tr('Vers zum Tag')} · {verseSource(day.verse)}</Text>
          <Text v="caption" color={colors.accent} style={{ fontWeight: '600' }}>{tr('Antippen für die Übersetzung')} ›</Text>
        </Pressable>
      ) : null}
      <VerseSheet verseKey={open ? day.verse : null} onClose={() => setOpen(false)} />
    </View>
  );
}
