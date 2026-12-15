import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { LogoMark } from './Logo';
import { Text } from './ui';
import { Pressable } from 'react-native';

/** Scrollbare Seite auf dem Seitenhintergrund, mit Pull-to-Refresh. */
export function Screen({ children, onRefresh, refreshing, header, gap = 14 }: { children: React.ReactNode; onRefresh?: () => void; refreshing?: boolean; header?: React.ReactNode; gap?: number }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.page }} contentContainerStyle={{ paddingBottom: space.xxl + insets.bottom }} keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} /> : undefined}>
      {header ?? <View style={{ height: insets.top + space.lg }} />}
      <View style={{ paddingHorizontal: space.lg, gap }}>{children}</View>
    </ScrollView>
  );
}

/** Seitentitel im hellen Bereich (Kalender, Spenden, Profil). */
export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.xl, paddingBottom: space.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <View style={{ flex: 1 }}>
        <Text v="title" color={colors.brand} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text v="body" color={colors.textSoft} style={{ marginTop: 6 }}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Dunkler Kopfbereich mit Muster (Start, Gebet, Verwaltung). */
export function HeaderBand({ children, onBack, backLabel = 'Zurück' }: { children: React.ReactNode; onBack?: () => void; backLabel?: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.header, paddingTop: insets.top + (onBack ? 4 : 16), paddingHorizontal: space.xl, paddingBottom: 18, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: -34, alignItems: 'center' }} pointerEvents="none" importantForAccessibility="no-hide-descendants"><LogoMark height={270} opacity={0.2} /></View>
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
          <Icon name="back" size={20} color={colors.accent} /><Text color={colors.accent} style={{ fontWeight: '600' }}>{backLabel}</Text>
        </Pressable>
      ) : null}
      {children}
    </View>
  );
}

/** Zurück-Zeile und Titel für Unterseiten (Editor, Anmeldung). */
export function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <HeaderBand onBack={onBack}>
      <Text v="h1" color="#FFFFFF" accessibilityRole="header" style={{ fontWeight: '700', paddingHorizontal: 4 }}>{title}</Text>
    </HeaderBand>
  );
}
