import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { Icon } from '../components/Icon';
import { HeaderBand, Screen } from '../components/Screen';
import { Card, ErrorState, Loading, Notice, Text } from '../components/ui';
import { useToast } from '../components/feedback';
import { adhanAvailable, alertsSupported, syncPrayerAlerts } from '../data/prayerAlerts';
import { AlertMode, AlertPrayer } from '../domain/settings';
import { useSettings } from '../data/settings';
import { useNav } from '../navigation/navigation';
import { useLoad } from '../data/useLoad';
import { isPrayer, nextPrayer } from '../domain/prayer';
import { berlinParts, dayKey, formatDayLong, untilText } from '../domain/time';
import { PrayerDay } from '../domain/types';
import { radius, space } from '../theme';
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

  const header = (
    <HeaderBand>
      <Text v="small" color={colors.onHeaderSoft} accessibilityRole="header">{formatDayLong(new Date(now).toISOString())} {p.year}{day ? ` · ${day.hijri}` : ''}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
        <View>
          <Text color={colors.accent} style={{ fontSize: 13 }}>Nächstes Gebet</Text>
          <Text color="#FFFFFF" style={{ fontSize: 34, fontWeight: '600', lineHeight: 40 }}>{next ? `${tr(next.name)} ${next.time}` : '–'}</Text>
        </View>
      </View>
      {next ? <Text color="#FFFFFF" style={{ fontSize: 15, fontWeight: '600', marginTop: 6 }}>noch {untilText(next.at, now).replace('in ', '')}</Text> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={`Standort: ${place.name}. Ändern`} onPress={() => nav.push({ name: 'location' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, minHeight: 40 }}>
        <Icon name="pin" size={14} color={colors.onHeaderSoft} stroke={2} />
        <Text v="small" color={colors.onHeaderSoft}>{place.name} · Standort ändern</Text>
      </Pressable>
    </HeaderBand>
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
              <View key={t.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: space.lg, marginHorizontal: 6, borderRadius: isNext ? 14 : 0, backgroundColor: isNext ? colors.tint : 'transparent', borderTopWidth: i > 0 && !isNext ? 1 : 0, borderTopColor: colors.divider }}>
                <View style={{ flex: 1 }}>
                  <Text v="h3" color={isPrayer(t) ? colors.text : colors.textSoft}>{t.name}</Text>
                  <Text arabic color={colors.muted} style={{ fontSize: 15, lineHeight: 22 }}>{t.arabic}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }} accessible accessibilityLabel={`${tr(t.name)} ${t.time} ${tr('Uhr')}${isNext ? `, ${tr('als Nächstes')}` : past ? `, ${tr('vergangen')}` : ''}`}>
                  <Text style={{ fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{t.time}</Text>
                  <Text v="caption" color={colors.muted} style={{ fontSize: 11 }}>{isNext ? 'als Nächstes' : past ? 'vergangen' : ''}</Text>
                </View>
                {alertsSupported && isPrayer(t) ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`${tr('Erinnerung für {0}', tr(t.name))}: ${tr(MODE_SHORT[settings.alerts[t.id as AlertPrayer]])}. ${tr('Tippen zum Wechseln')}`}
                    onPress={() => cycleBell(t.id as AlertPrayer)} style={{ minWidth: 64, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={bellIcon(settings.alerts[t.id as AlertPrayer])} size={24} color={settings.alerts[t.id as AlertPrayer] === 'off' ? colors.muted : colors.brand}
                      fill={settings.alerts[t.id as AlertPrayer] === 'sound' || settings.alerts[t.id as AlertPrayer] === 'adhan' ? colors.accent : 'none'} />
                    <Text v="caption" color={settings.alerts[t.id as AlertPrayer] === 'off' ? colors.muted : colors.brand} style={{ fontSize: 11, fontWeight: '600' }}>{MODE_SHORT[settings.alerts[t.id as AlertPrayer]]}</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </Card>
      ) : null}
      {alertsSupported ? (
        <Text v="small" color={colors.textSoft} style={{ paddingHorizontal: space.lg }}>
          Tippe auf die Glocke eines Gebets: Ton, Vibration, lautlos, aus. Die Erinnerungen laufen auf dem Handy, auch ohne Internet.
        </Text>
      ) : <Notice text="Erinnerungen gibt es in der App auf dem Handy, nicht im Browser." />}
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: space.lg }}>
        Berechnet nach der Methode der Muslimischen Weltliga für deinen Standort. Kleine Abweichungen zum Gebetsplan der Gemeinde sind möglich; maßgeblich ist der Aushang.
      </Text>
    </Screen>
  );
}
