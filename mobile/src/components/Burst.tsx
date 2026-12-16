import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useTheme } from '../theme/appearance';

const PARTS = 12;

/**
 * Kleine Feier beim Mabruk: Funken fliegen aus dem Knopf und verblassen, der Knopf federt kurz.
 * `play` wird bei jedem Antippen um 1 erhöht; beim ersten Anzeigen passiert nichts.
 */
export function Burst({ play, children }: { play: number; children: React.ReactNode }) {
  const { colors } = useTheme();
  const t = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    t.setValue(0);
    Animated.parallel([
      Animated.timing(t, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.18, duration: 120, useNativeDriver: true }),
        Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }),
      ]),
    ]).start();
  }, [play, t, pop]);
  const palette = [colors.accent, colors.brand, '#E8B4B8', '#9CC5A1'];
  return (
    <View>
      <Animated.View style={{ transform: [{ scale: pop }] }}>{children}</Animated.View>
      <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 }} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: PARTS }, (_, i) => {
          const angle = (i / PARTS) * Math.PI * 2;
          const dist = 34 + (i % 3) * 12;
          return (
            <Animated.View key={i} style={{
              position: 'absolute', width: 8, height: 8, marginLeft: -4, marginTop: -4, borderRadius: i % 2 ? 4 : 1, backgroundColor: palette[i % palette.length],
              opacity: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * dist] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * dist] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 180}deg`] }) },
                { scale: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1, 0.6] }) },
              ],
            }} />
          );
        })}
      </View>
    </View>
  );
}

/**
 * Ruhige Rückmeldung beim Beileid: ein sanfter Lichtkreis breitet sich langsam aus und verblasst,
 * ohne Farben und ohne Bewegung des Knopfs. `play` wird bei jedem Antippen um 1 erhöht.
 */
export function Calm({ play, children }: { play: number; children: React.ReactNode }) {
  const { colors } = useTheme();
  const t = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    t.setValue(0);
    Animated.timing(t, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [play, t]);
  return (
    <View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{
          width: 120, height: 120, borderRadius: 60, borderWidth: 2, borderColor: colors.muted,
          opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.5, 0] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.4] }) }],
        }} />
      </View>
      {children}
    </View>
  );
}
