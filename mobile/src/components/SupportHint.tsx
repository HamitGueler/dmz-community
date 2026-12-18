import React from 'react';
import { Pressable, View } from 'react-native';
import { tr } from '../i18n/lang';
import { radius } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { Text } from './ui';

/**
 * Dezenter Hinweis auf Start (README, Abschnitt 21): eine Zeile, frühestens nach einer Woche Nutzung, nie für
 * Unterstützer, nach dem Ausblenden 90 Tage nicht mehr. Die Regel steht in `domain/support.ts` (`showSupportHint`).
 */
export function SupportHint({ onOpen, onClose }: { onOpen: () => void; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="summary" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.tintBorder, borderRadius: radius.lg, paddingVertical: 6, paddingStart: 14, paddingEnd: 4 }}>
      <Icon name="heart" size={18} color={colors.tintInk} />
      <Text v="small" color={colors.tintStrong} style={{ flex: 1 }}>Die App ist kostenlos. Magst du sie freiwillig unterstützen?</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('App unterstützen')} onPress={onOpen} style={{ minHeight: 48, justifyContent: 'center' }}>
        <View style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.fill, justifyContent: 'center' }}><Text color={colors.onFill} style={{ fontSize: 14, fontWeight: '600' }}>Mehr</Text></View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Hinweis ausblenden')} onPress={onClose} style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="close" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}
