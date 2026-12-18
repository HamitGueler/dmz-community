import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View } from 'react-native';
import { tr } from '../i18n/lang';
import { useTheme } from '../theme/appearance';
import { Text } from './ui';

const PARTS = 28;

/**
 * Mabruk-Feier, wenn eine Gemeinde-Challenge ihr Ziel erreicht (README, Abschnitt 19): Funken in den DMZ-Farben fliegen aus der Mitte,
 * dazu „مبروك“ und „Ziel erreicht!“. Liegt über dem Elternelement, verschwindet nach 2,6 s oder beim Antippen.
 * Mit „Bewegung reduzieren“ im Handy erscheint nur der Text. `play` wird für jede Feier um 1 erhöht; 0 zeigt nichts.
 */
export function Celebration({ play, title = 'Ziel erreicht!' }: { play: number; title?: string }) {
  const { colors } = useTheme();
  const t = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const [visible, setVisible] = useState(false);
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    if (play <= 0) return;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (cancelled) return;
      setCalm(!!reduce); setVisible(true);
      AccessibilityInfo.announceForAccessibility?.(tr('Mabruk! {0}', tr(title)));
      t.setValue(0); fade.setValue(0);
      Animated.parallel([
        Animated.timing(t, { toValue: 1, duration: 1600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.spring(fade, { toValue: 1, friction: 5, useNativeDriver: true }),
          Animated.delay(1700),
          Animated.timing(fade, { toValue: 0, duration: 500, useNativeDriver: true }),
        ]),
      ]).start(({ finished }) => { if (finished && !cancelled) setVisible(false); });
    });
    return () => { cancelled = true; };
  }, [play, t, fade, title]);

  if (!visible) return null;
  const palette = [colors.accent, '#FFFFFF', colors.gold, '#9CC5A1', '#E8B4B8'];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr('Schließen')} onPress={() => setVisible(false)}
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
      <Animated.View style={{ alignItems: 'center', paddingHorizontal: 28, paddingVertical: 18, borderRadius: 20, backgroundColor: colors.header, opacity: fade,
        transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
        <Text arabic color={colors.accent} style={{ fontSize: 40, lineHeight: 64 }}>مبروك</Text>
        <Text color="#FFFFFF" style={{ fontSize: 20, fontWeight: '700', textAlign: 'center' }}>{tr(title)}</Text>
      </Animated.View>
      {calm ? null : (
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 }}>
          {Array.from({ length: PARTS }, (_, i) => {
            const angle = (i / PARTS) * Math.PI * 2;
            const dist = 90 + (i % 4) * 28;
            return (
              <Animated.View key={i} style={{
                position: 'absolute', width: 10, height: 10, marginLeft: -5, marginTop: -5, borderRadius: i % 2 ? 5 : 2, backgroundColor: palette[i % palette.length],
                opacity: t.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 0.8, 0] }),
                transform: [
                  { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * dist] }) },
                  { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * dist + 40] }) },
                  { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 270}deg`] }) },
                ],
              }} />
            );
          })}
        </View>
      )}
    </Pressable>
  );
}
