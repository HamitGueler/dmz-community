import React from 'react';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { isWebPreview } from '../data/config';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';
import { Text } from './ui';

/**
 * Web-Vorschau (README, Abschnitt 11): schmale Zeile über der ganzen App, damit niemand die Beispielbeiträge für echt hält (Koran, Bittgebete und Gebetszeiten sind echt).
 * Sie übernimmt den Abstand zur Statusleiste; darunter zählt er nicht noch einmal. Außerhalb der Vorschau ohne Wirkung.
 */
export function WebPreviewFrame({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  if (!isWebPreview) return children;
  return (
    <>
      <View accessibilityRole="summary" style={{ backgroundColor: colors.tint, borderBottomWidth: 1, borderBottomColor: colors.tintBorder, paddingTop: insets.top + space.xs, paddingBottom: space.xs, paddingHorizontal: space.md }}>
        <Text v="caption" color={colors.tintStrong} style={{ textAlign: 'center' }}>Vorschau: Beiträge und Zahlen sind Beispiele</Text>
      </View>
      <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>{children}</SafeAreaInsetsContext.Provider>
    </>
  );
}
