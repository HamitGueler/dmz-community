import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { HeaderPattern } from '../components/Icon';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Card, ErrorState, Loading, Text } from '../components/ui';
import { useLoad } from '../data/useLoad';
import { isPrayer, nextPrayer } from '../domain/prayer';
import { berlinParts, dayKey, formatDayLong, untilText } from '../domain/time';
import { PrayerDay } from '../domain/types';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Gebet: Zeiten des Tages, nächstes Gebet groß im Kopf. Zeiten sind berechnet (README, Abschnitt 9). */
export function PrayerScreen() {
  const { colors } = useTheme();
  const { api } = useSession();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const today = dayKey(new Date(now).toISOString());
  const load = useLoad<{ day: PrayerDay; tomorrow: PrayerDay | null }>(async () => {
    const day = await api.prayerTimes(today);
    if (nextPrayer(day, Date.now())) return { day, tomorrow: null };
    return { day, tomorrow: await api.prayerTimes(dayKey(new Date(Date.now() + 24 * 3600_000).toISOString())) };
  }, [api, today]);

  const day = load.data?.day;
  const next = day ? nextPrayer(day, now) ?? (load.data?.tomorrow ? nextPrayer(load.data.tomorrow, now) : null) : null;
  const p = berlinParts(now);

  const header = (
    <View style={{ backgroundColor: colors.header, paddingTop: insets.top + 16, paddingHorizontal: space.xl, paddingBottom: 26, alignItems: 'center', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 45, top: -70, opacity: 0.09 }} pointerEvents="none"><HeaderPattern size={300} color="#FFFFFF" /></View>
      <Text v="small" color={colors.onHeaderSoft} accessibilityRole="header">{formatDayLong(new Date(now).toISOString())} {p.year}{day ? ` · ${day.hijri}` : ''}</Text>
      <Text color={colors.accent} style={{ fontSize: 14, marginTop: 18 }}>Nächstes Gebet</Text>
      <Text color="#FFFFFF" style={{ fontSize: 44, fontWeight: '600', lineHeight: 50, marginTop: 4 }}>{next ? `${next.name} ${next.time}` : '–'}</Text>
      {next ? (
        <View style={{ marginTop: 12, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.headerGlass }}>
          <Text color="#FFFFFF" style={{ fontSize: 14, fontWeight: '600' }}>noch {untilText(next.at, now).replace('in ', '')}</Text>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
        <Icon name="pin" size={14} color={colors.onHeaderSoft} stroke={2} />
        <Text v="small" color={colors.onHeaderSoft}>Berlin · berechnete Gebetszeiten</Text>
      </View>
    </View>
  );

  return (
    <Screen header={header} onRefresh={load.refresh} refreshing={load.refreshing}>
      <View style={{ height: 2 }} />
      {load.loading && !load.data ? <Loading /> : null}
      {load.error && !load.data ? <ErrorState message={load.error} onRetry={load.reload} /> : null}
      {day ? (
        <Card style={{ paddingVertical: 6, paddingHorizontal: 0 }}>
          {day.times.map((t, i) => {
            const isNext = next?.id === t.id && next.at.slice(0, 10) === t.at.slice(0, 10);
            const past = new Date(t.at).getTime() <= now;
            return (
              <View key={t.id} accessible accessibilityLabel={`${t.name} ${t.time} Uhr${isNext ? ', als Nächstes' : past ? ', vergangen' : ''}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: space.lg, marginHorizontal: 6, borderRadius: isNext ? 14 : 0, backgroundColor: isNext ? colors.tint : 'transparent', borderTopWidth: i > 0 && !isNext ? 1 : 0, borderTopColor: colors.divider }}>
                <View style={{ flex: 1 }}>
                  <Text v="h3" color={isPrayer(t) ? colors.text : colors.textSoft}>{t.name}</Text>
                  <Text arabic color={colors.muted} style={{ fontSize: 15, lineHeight: 22 }}>{t.arabic}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{t.time}</Text>
                  <Text v="caption" color={colors.muted} style={{ fontSize: 11 }}>{isNext ? 'als Nächstes' : past ? 'vergangen' : ''}</Text>
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: space.lg }}>
        Berechnet nach der Methode der Muslimischen Weltliga für Berlin. Kleine Abweichungen zum Gebetsplan der Gemeinde sind möglich; maßgeblich ist der Aushang.
      </Text>
    </Screen>
  );
}
