import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import { isRtl, tr } from '../i18n/lang';
import { useLang } from '../i18n';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { Text } from './ui';

const THUMB = 28;

/**
 * Schieberegler über feste Stufen (Wunsch HG: „Balken, wo man anpassen kann“). Ziehen oder Tippen auf den Balken,
 * dazu Minus/Plus mit 48 dp für feine Schritte und Bedienungshilfen („anpassbar“, Wischen hoch/runter).
 * Ohne native Zusatzbibliothek, läuft auf Android, iOS und im Browser; auf Arabisch läuft der Balken von rechts.
 */
export function AmountSlider({ index, count, onChange, format, label }: { index: number; count: number; onChange: (i: number) => void; format: (i: number) => string; label: string }) {
  const { colors } = useTheme();
  const rtl = isRtl(useLang());
  const [width, setWidth] = useState(0);
  const start = useRef(0);
  const last = useRef(index);
  last.current = index;
  const clamp = (i: number) => Math.min(count - 1, Math.max(0, i));
  const fromX = (x: number) => {
    if (width <= THUMB) return last.current;
    const f = (x - THUMB / 2) / (width - THUMB);
    return clamp(Math.round((rtl ? 1 - f : f) * (count - 1)));
  };
  const set = (i: number) => { if (i !== last.current) { last.current = i; onChange(i); } };

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { start.current = e.nativeEvent.locationX; set(fromX(start.current)); },
    onPanResponderMove: (_, g) => set(fromX(start.current + g.dx)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [width, rtl, count, onChange]);

  // Physisch links/rechts statt start/end: die Position kommt aus locationX (immer von links gemessen).
  const pct = count > 1 ? index / (count - 1) : 0;
  const offset = pct * Math.max(0, width - THUMB);
  const step = (d: number) => set(clamp(index + d));

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Weniger')} disabled={index === 0} onPress={() => step(-1)}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: index === 0 ? 0.35 : 1 }}>
          <View style={{ width: 22, height: 2.2, borderRadius: 1, backgroundColor: colors.brand }} />
        </Pressable>
        <View
          {...pan.panHandlers}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={tr(label)}
          accessibilityValue={{ text: format(index) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          style={{ flex: 1, height: 48, justifyContent: 'center' }}>
          <View pointerEvents="none" style={{ height: 10, marginHorizontal: THUMB / 2 - 4, borderRadius: 5, backgroundColor: colors.track, overflow: 'hidden' }}>
            <View style={{ position: 'absolute', top: 0, bottom: 0, ...(rtl ? { right: 0 } : { left: 0 }), width: `${Math.round(pct * 100)}%`, borderRadius: 5, backgroundColor: colors.progress }} />
          </View>
          <View pointerEvents="none" style={{ position: 'absolute', ...(rtl ? { right: offset } : { left: offset }), width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: colors.card, borderWidth: 3, borderColor: colors.progress, elevation: 3, shadowColor: colors.shadow, shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Mehr')} disabled={index === count - 1} onPress={() => step(1)}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: index === count - 1 ? 0.35 : 1 }}>
          <Icon name="plus" size={22} color={colors.brand} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 52 }}>
        <Text v="caption" color={colors.muted}>{format(0)}</Text>
        <Text v="caption" color={colors.muted}>{format(count - 1)}</Text>
      </View>
    </View>
  );
}
