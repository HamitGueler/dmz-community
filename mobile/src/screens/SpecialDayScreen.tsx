import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { KIND_ICON, KIND_LABEL } from '../components/SpecialDayCard';
import { Icon } from '../components/Icon';
import { Screen, SubHeader } from '../components/Screen';
import { Button, Card, Text } from '../components/ui';
import { verseSource } from '../components/VerseSheet';
import { useVerseTranslation } from '../data/verseOfDay';
import { hijriText } from '../domain/hijri';
import { parseRef, verseText } from '../domain/quran';
import { pageOf } from '../domain/quranPages';
import { SpecialDay } from '../domain/types';
import { getLang, tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';

/** Detailseite eines besonderen Tages: Bedeutung, Hinweis, Vers zum Tag ganz mit Übersetzung und Quelle, Link in den Mushaf. */
export function SpecialDayScreen({ day, when }: { day: SpecialDay; when: 'Heute' | 'Morgen' }) {
  const { colors } = useTheme();
  const nav = useNav();
  const [y, m, d] = day.date.split('-').map(Number);
  const t = useVerseTranslation(day.verse);
  const ar = day.verse ? verseText(day.verse) : null;
  const ref = day.verse ? parseRef(day.verse) : null;
  return (
    <Screen header={<SubHeader title={day.title} onBack={nav.pop} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name={KIND_ICON[day.kind]} size={20} color={colors.tintInk} /></View>
        <View style={{ flex: 1 }}>
          <Text v="label" color={colors.tintInk}>{tr(when)} · {tr(KIND_LABEL[day.kind])}</Text>
          <Text v="small" color={colors.muted}>{hijriText(y, m, d)}</Text>
        </View>
      </View>
      <Card style={{ gap: 8 }}>
        <Text v="bodyLg">{day.hint}</Text>
        {day.message ? <Text v="body" color={colors.textSoft} style={{ fontStyle: 'italic' }}>{day.message}</Text> : null}
      </Card>
      {ar && day.verse && ref ? (
        <Card style={{ gap: space.md }}>
          <Text v="label" color={colors.tintInk}>{tr('Vers zum Tag')}</Text>
          <Text arabic style={{ fontSize: 24, lineHeight: 44, textAlign: 'right', writingDirection: 'rtl' }}>{ar}</Text>
          {getLang() === 'ar' ? null : t.loading && !t.data ? <ActivityIndicator color={colors.brand} />
            : t.error ? <Text v="small" color={colors.muted}>{tr('Übersetzung gerade nicht verfügbar (Internet?).')}</Text>
            : t.data ? <Text v="bodyLg" color={colors.text}>{t.data.text}</Text>
            : <Text v="small" color={colors.muted}>{tr('Für diesen Vers gibt es in dieser Sprache keine eigene Übersetzung.')}</Text>}
          <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: space.md, gap: 2 }}>
            <Text v="small" style={{ fontWeight: '600' }}>{verseSource(day.verse)}</Text>
            {t.data ? <Text v="caption" color={colors.muted}>{tr('Übersetzung: {0}, über Quran.com.', t.data.credit)}</Text> : null}
            <Text v="caption" color={colors.muted}>{tr('Der Vers ist eine Auswahl der App zum Thema des Tages.')}</Text>
          </View>
          <Button label="Im Koran lesen" kind="outline" icon="book" onPress={() => nav.push({ name: 'surah', n: ref.surah, page: pageOf(ref.surah, ref.ayah) })} />
        </Card>
      ) : null}
    </Screen>
  );
}
