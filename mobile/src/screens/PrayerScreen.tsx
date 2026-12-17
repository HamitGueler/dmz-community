import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { Icon } from '../components/Icon';
import { HeaderBand, Screen } from '../components/Screen';
import { Button, Card, ErrorState, Loading, Notice, Text } from '../components/ui';
import { useToast } from '../components/feedback';
import { adhanAvailable, alertsSupported, syncPrayerAlerts } from '../data/prayerAlerts';
import { AlertMode, AlertPrayer } from '../domain/settings';
import { useSettings } from '../data/settings';
import { useNav } from '../navigation/navigation';
import { useLoad } from '../data/useLoad';
import { isPrayer, nextPrayer, prayerProgress } from '../domain/prayer';
import { berlinParts, dayKey, formatDayLong, untilText } from '../domain/time';
import { PrayerDay } from '../domain/types';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

const MODE_SHORT: Record<AlertMode, string> = { off: 'Aus', silent: 'Lautlos', vibrate: 'Vibration', sound: 'Ton', adhan: 'Adhan' };

/** Gebet: Zeiten des Tages, nächstes Gebet groß im Kopf. Zeiten sind berechnet (README, Abschnitt 9). */
export function PrayerScreen() {
  const { colors } = useTheme();
  const { api } = useSession();
  const toast = useToast();
  const nav = useNav();
  const { settings, update } = useSettings();
  const place = settings.location;
  const at = useMemo(() => ({ lat: place.lat, lon: place.lon }), [place.lat, place.lon]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const today = dayKey(new Date(now).toISOString());
  const load = useLoad<{ day: PrayerDay; tomorrow: PrayerDay | null }>(async () => {
    const day = await api.prayerTimes(today, at);
    if (nextPrayer(day, Date.now())) return { day, tomorrow: null };
    return { day, tomorrow: await api.prayerTimes(dayKey(new Date(Date.now() + 24 * 3600_000).toISOString()), at) };
  }, [api, today, at]);

  const day = load.data?.day;
  const next = day ? nextPrayer(day, now) ?? (load.data?.tomorrow ? nextPrayer(load.data.tomorrow, now) : null) : null;
  const p = berlinParts(now);

  // Die Glocke schaltet bei jedem Tippen weiter: Ton, Vibration, lautlos (nur Hinweis), aus (und Adhan, falls enthalten).
  const CYCLE: AlertMode[] = ['off', 'sound', 'vibrate', 'silent', ...(adhanAvailable ? (['adhan'] as AlertMode[]) : [])];
  const apply = async (nextSettings: typeof settings) => {
    update(() => nextSettings);
    try {
      const r = await syncPrayerAlerts(api, nextSettings, true);
      if (r === 'denied') toast.notify('Benachrichtigungen sind für die App ausgeschaltet. Bitte in den Handy-Einstellungen erlauben.');
    } catch { toast.notify('Die Erinnerungen konnten nicht eingeplant werden. Bitte später erneut versuchen.'); }
  };
  const cycleBell = (id: AlertPrayer) => {
    const mode = CYCLE[(CYCLE.indexOf(settings.alerts[id]) + 1) % CYCLE.length];
    void apply({ ...settings, alerts: { ...settings.alerts, [id]: mode }, alertStyle: mode === 'off' ? settings.alertStyle : mode });
  };
  const bellIcon = (m: AlertMode) => (m === 'off' ? 'bellOff' : m === 'vibrate' ? 'vibrate' : m === 'silent' ? 'bell' : 'bellRing');

  const progress = next && load.data ? prayerProgress([...load.data.day.times, ...(load.data.tomorrow?.times ?? [])], next, now) : 0;
  // Nächster Freitag (heute, wenn heute Freitag ist), mittags als Bezugszeit für das Datum.
  const nextFriday = new Date(Date.UTC(p.year, p.month0, p.day + ((5 - p.weekday + 7) % 7), 12)).toISOString();

  const header = (
    <HeaderBand>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text color={colors.onHeader} style={{ fontSize: 15, fontWeight: '600' }} accessibilityRole="header">{formatDayLong(new Date(now).toISOString())}</Text>
          {day ? <Text v="small" color={colors.onHeaderSoft}>{day.hijri}</Text> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Standort: {0}. Ändern', place.name)} onPress={() => nav.push({ name: 'location' })}
          style={{ minHeight: 44, maxWidth: '55%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.headerGlass }}>
          <Icon name="pin" size={16} color={colors.onHeaderSoft} />
          <Text v="small" color={colors.onHeader} style={{ fontWeight: '500', flexShrink: 1 }} numberOfLines={1}>{place.name}</Text>
        </Pressable>
      </View>
      <Text v="small" color={colors.onHeaderSoft} style={{ marginTop: 16 }}>Nächstes Gebet</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
        <Text color={colors.onHeader} style={{ fontSize: 34, fontWeight: '700', lineHeight: 42 }}>{next ? tr(next.name) : '–'}</Text>
        {next ? <Text color={colors.accent} style={{ fontSize: 34, fontWeight: '400', lineHeight: 42, fontVariant: ['tabular-nums'] }}>{next.time}</Text> : null}
        {next ? <Text arabic color={colors.onHeaderSoft} style={{ marginStart: 'auto', fontSize: 24, lineHeight: 40 }}>{next.arabic}</Text> : null}
      </View>
      {next ? <Text color={colors.accent} style={{ fontSize: 15, fontWeight: '600', marginTop: 2 }}>{untilText(next.at, now)}</Text> : null}
      {next ? (
        <View style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.16)', marginTop: 12, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={{ width: `${progress}%`, height: '100%', backgroundColor: colors.accent, borderRadius: 2 }} />
        </View>
      ) : null}
    </HeaderBand>
  );

  return (
    <Screen header={header} onRefresh={load.refresh} refreshing={load.refreshing} gap={12}>
      <View style={{ height: 4 }} />
      {load.loading && !load.data ? <Loading /> : null}
      {load.error && !load.data ? <ErrorState message={load.error} onRetry={load.reload} /> : null}
      {day ? (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {day.times.map((t, i) => {
            const isNext = next?.id === t.id && next.at.slice(0, 10) === t.at.slice(0, 10);
            const past = new Date(t.at).getTime() <= now;
            const mode = isPrayer(t) ? settings.alerts[t.id as AlertPrayer] : null;
            const note = isNext ? `${tr('Als Nächstes')} · ${untilText(t.at, now)}` : past ? tr('Vorbei') : mode && alertsSupported ? tr('Erinnerung: {0}', tr(MODE_SHORT[mode])) : '';
            return (
              <View key={t.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, paddingVertical: 8, paddingStart: space.lg, paddingEnd: 8, backgroundColor: isNext ? colors.tint : 'transparent', borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.divider }}>
                <View style={{ flex: 1 }} accessible accessibilityLabel={`${tr(t.name)} ${t.time} ${tr('Uhr')}${isNext ? `, ${tr('als Nächstes')}` : past ? `, ${tr('vergangen')}` : ''}`}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: isNext ? '700' : '600' }} color={past && !isNext ? colors.muted : colors.text}>{t.name}</Text>
                    <Text arabic color={colors.muted} style={{ fontSize: 17, lineHeight: 26 }}>{t.arabic}</Text>
                  </View>
                  {note ? <Text v="caption" color={isNext ? colors.tintInk : colors.muted} style={{ fontWeight: isNext ? '600' : '400' }}>{note}</Text> : null}
                </View>
                <Text style={{ fontSize: 20, lineHeight: 24, fontWeight: isNext ? '700' : '500', fontVariant: ['tabular-nums'] }} color={past && !isNext ? colors.muted : isNext ? colors.brand : colors.text}>{t.time}</Text>
                {alertsSupported && mode ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`${tr('Erinnerung für {0}', tr(t.name))}: ${tr(MODE_SHORT[mode])}. ${tr('Tippen zum Wechseln')}`}
                    onPress={() => cycleBell(t.id as AlertPrayer)} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: mode !== 'off' && !isNext ? colors.surfaceMuted : 'transparent' }}>
                    <Icon name={bellIcon(mode)} size={22} color={mode === 'off' ? colors.muted : isNext ? colors.tintInk : colors.brand} />
                  </Pressable>
                ) : alertsSupported ? <View style={{ width: 48 }} /> : null}
              </View>
            );
          })}
        </Card>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Freitagsgebet am {0}. Im Kalender ansehen', formatDayLong(nextFriday))} onPress={() => nav.switchTab('calendar')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name="prayer" size={20} color={colors.tintInk} /></View>
          <View style={{ flex: 1 }}>
            <Text v="bodyLg" style={{ fontWeight: '600' }}>Freitagsgebet</Text>
            <Text v="small" color={colors.muted}>{tr('{0} · zur Zuhr-Zeit, Khutba laut Aushang', formatDayLong(nextFriday))}</Text>
          </View>
          <Icon name="chevron" size={18} color={colors.muted} />
        </Card>
      </Pressable>
      {alertsSupported ? (
        <Text v="small" color={colors.textSoft} style={{ marginHorizontal: 4 }}>
          Tippe auf die Glocke eines Gebets: Ton, Vibration, lautlos, aus. Die Erinnerungen laufen auf dem Handy, auch ohne Internet.
        </Text>
      ) : <Notice text="Erinnerungen gibt es in der App auf dem Handy, nicht im Browser." />}
      <Text v="small" color={colors.muted} style={{ marginHorizontal: 4 }}>
        Berechnet nach der Methode der Muslimischen Weltliga für deinen Standort. Kleine Abweichungen zum Gebetsplan der Gemeinde sind möglich; maßgeblich ist der Aushang.
      </Text>
      {settings.location.source === 'default' ? (
        <Button label="Standort bestimmen" kind="outline" icon="pin" onPress={() => nav.push({ name: 'location' })} />
      ) : null}
    </Screen>
  );
}
