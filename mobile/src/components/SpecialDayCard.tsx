import React from 'react';
import { Pressable, View } from 'react-native';
import { useVerseTranslation } from '../data/verseOfDay';
import { hijriText } from '../domain/hijri';
import { verseText } from '../domain/quran';
import { SpecialDay } from '../domain/types';
import { fitsRow } from '../domain/verseOfDay';
import { getLang, tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon, IconName } from './Icon';
import { Text } from './ui';
import { verseSource } from './VerseSheet';

export const KIND_LABEL = { fasten: 'Fasten', fest: 'Fest', nacht: 'Besondere Nacht', info: 'Hinweis' } as const;
export const KIND_ICON: Record<SpecialDay['kind'], IconName> = { fasten: 'moon', fest: 'sun', nacht: 'moon', info: 'info' };

/**
 * Besonderer Tag auf Start (README, Abschnitt 17): schmale beige Karte statt der früheren großen dunklen Karte.
 * Darunter der Vers zum Tag, ganz und mit Quelle (Wunsch HG, Dez 2026); lange Verse nur als Quelle, ganz auf der Detailseite.
 * Antippen öffnet die Detailseite mit Bedeutung, Hinweis und Vers.
 */
export function SpecialDayCard({ day, when }: { day: SpecialDay; when: 'Heute' | 'Morgen' }) {
  const { colors } = useTheme();
  const nav = useNav();
  const [y, m, d] = day.date.split('-').map(Number);
  const t = useVerseTranslation(day.verse);
  const arabicUi = getLang() === 'ar';
  const ar = day.verse ? verseText(day.verse) : null;
  // Auf Arabisch steht der Koran-Wortlaut selbst, sonst die Übersetzung; beides nur, wenn der ganze Vers in die Karte passt.
  const verseLine = arabicUi ? (ar && fitsRow(ar) ? ar : null) : t.data && fitsRow(t.data.text) ? t.data.text : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${tr(when)}: ${day.title}. ${tr('Details öffnen')}`} onPress={() => nav.push({ name: 'specialDay', day, when })}
      style={{ backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.tintBorder, borderRadius: radius.lg, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={KIND_ICON[day.kind]} size={18} color={colors.tintInk} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600' }}>{tr(when)} · {hijriText(y, m, d)}</Text>
          <Text v="bodyLg" style={{ fontWeight: '600' }}>{day.title}</Text>
        </View>
        <Icon name="chevron" size={18} color={colors.tintInk} />
      </View>
      {day.verse ? (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.tintBorder, paddingTop: 10, gap: 4 }}>
          {verseLine ? <Text arabic={arabicUi} v="small" color={colors.textSoft} style={arabicUi ? { fontSize: 19, lineHeight: 34 } : { fontStyle: 'italic' }}>{arabicUi ? verseLine : `„${verseLine}“`}</Text> : null}
          <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600' }}>{tr('Vers zum Tag')} · {verseSource(day.verse)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
