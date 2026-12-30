import React from 'react';
import { Pressable, View } from 'react-native';
import { verseTranslations } from '../data/quranApi';
import { useQuranSettings } from '../data/quranSettings';
import { useLoad } from '../data/useLoad';
import { duaOfDay, duaSource, duaTranslation } from '../domain/duas';
import { translationInfo } from '../domain/quranSettings';
import { duaArabic } from '../screens/DuaScreen';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { Card, Text } from './ui';

/**
 * Bittgebet des Tages auf der Startseite (README, Abschnitt 18): ein Gebet aus dem Koran, exakt auf die Bitte zugeschnitten
 * (`domain/duas.ts`), mit Übersetzung nach den Leseeinstellungen. Antippen öffnet das ganze Gebet mit Audio.
 * Ohne Internet bleibt der arabische Text mit Umschrift; die Übersetzung zeigt dann einen Hinweis.
 */
export function DuaOfDayCard({ dateKey }: { dateKey: string }) {
  const { colors } = useTheme();
  const nav = useNav();
  const settings = useQuranSettings();
  const dua = duaOfDay(dateKey);
  const info = translationInfo(settings.translation);
  const none = settings.translation === '0';
  const keys = Array.from(new Set(dua.segments.map((s) => s.ref)));
  const t = useLoad(async () => (none ? null : duaTranslation(dua, await verseTranslations(keys, settings.translation), info.lang || 'de')), [dua.id, settings.translation]);

  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="book" size={16} color={colors.brand} stroke={2} />
        <Text v="label" color={colors.brand}>{tr('Bittgebet des Tages')}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Bittgebet des Tages: {0}. Ganz lesen und anhören', tr(dua.title))} onPress={() => nav.push({ name: 'dua', id: dua.id })}
        style={{ gap: 8, minHeight: 48 }}>
        <Text v="h3">{tr(dua.title)}</Text>
        <Text arabic style={{ fontSize: 22, lineHeight: 40, textAlign: 'right', writingDirection: 'rtl' }}>{duaArabic(dua)}</Text>
        {none || t.error ? <Text v="small" color={colors.muted} style={{ fontStyle: 'italic' }}>{dua.translit}</Text> : null}
        {t.data ? <Text v="body" color={colors.textSoft}>{t.data.text}</Text> : null}
        {t.data && !t.data.exact ? <Text v="caption" color={colors.muted}>{tr('Hinweis: Hier steht die Übersetzung des ganzen Verses.')}</Text> : null}
        {t.loading && !none ? <Text v="small" color={colors.muted}>{tr('Übersetzung wird geladen …')}</Text> : null}
        {t.error ? <Text v="caption" color={colors.muted}>{tr('Übersetzung gerade nicht verfügbar (Internet?).')}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 }}>
          <Text v="caption" color={colors.tintInk} style={{ flex: 1, fontWeight: '600' }}>{duaSource(dua)}</Text>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.md, backgroundColor: colors.tint }}>
            <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600' }}>{tr('Ganz lesen')} ›</Text>
          </View>
        </View>
        {!none && t.data ? <Text v="caption" color={colors.muted} style={{ marginTop: -space.xs }}>{tr('Übersetzung: {0}, über Quran.com.', info.credit)}</Text> : null}
      </Pressable>
    </Card>
  );
}
