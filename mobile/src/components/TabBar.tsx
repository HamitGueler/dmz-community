import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tr } from '../i18n/lang';
import { useTheme } from '../theme/appearance';
import { choices } from '../theme/choices';
import { Icon, IconName } from './Icon';
import { Text } from './ui';

export type TabName = 'start' | 'prayer' | 'read' | 'calendar' | 'donate' | 'profile';
export const TABS: { id: TabName; label: string; icon: IconName }[] = [
  { id: 'start', label: 'Start', icon: 'home' }, { id: 'prayer', label: 'Gebet', icon: 'prayer' }, { id: 'read', label: 'Lesen', icon: 'book' }, { id: 'calendar', label: 'Kalender', icon: 'calendar' },
  { id: 'donate', label: 'Spenden', icon: 'heart' }, { id: 'profile', label: 'Profil', icon: 'user' },
];

/** Reiter der unteren Leiste; ohne Profil, wenn Wahlpunkt B auf fünf Reiter steht (Profil dann über das Bild oben rechts auf Start). */
export const visibleTabs = () => (choices.profileTab ? TABS : TABS.filter((t) => t.id !== 'profile'));

/** Untere Leiste: Start, Gebet, Lesen, Kalender, Spenden, Profil (README Abschnitt 3). */
export function TabBar({ active, onSelect, badge }: { active: TabName; onSelect: (t: TabName) => void; badge?: TabName | null }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 10), paddingTop: 6, paddingHorizontal: 2 }}>
      {visibleTabs().map((t) => {
        const on = t.id === active;
        return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={tr(t.label)} accessibilityState={{ selected: on }} onPress={() => onSelect(t.id)}
            style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <View style={{ width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.navPill : 'transparent' }}>
              <Icon name={t.icon} color={on ? colors.navActive : colors.navInactive} stroke={on ? 2 : 1.8} />
              {badge === t.id ? <View style={{ position: 'absolute', top: 2, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.gold, borderWidth: 2, borderColor: colors.card }} /> : null}
            </View>
            <Text v="caption" color={on ? colors.navActive : colors.navInactive} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
              style={{ fontSize: 12, lineHeight: 16, fontWeight: on ? '700' : '500', paddingHorizontal: 2, textAlign: 'center' }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
