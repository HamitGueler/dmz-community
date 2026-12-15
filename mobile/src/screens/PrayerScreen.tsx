import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { HeaderPattern } from '../components/Icon';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Button, Card, ErrorState, Loading, Notice, Select, SectionTitle, Text } from '../components/ui';
import { useToast } from '../components/feedback';
import { adhanAvailable, alertsSupported, syncPrayerAlerts } from '../data/prayerAlerts';
import { ALERT_PRAYERS, AlertMode, AlertPrayer } from '../domain/settings';
import { useSettings } from '../data/settings';
import { placeById } from '../domain/places';
import { useNav } from '../navigation/navigation';
import { useLoad } from '../data/useLoad';
import { isPrayer, nextPrayer } from '../domain/prayer';
import { berlinParts, dayKey, formatDayLong, untilText } from '../domain/time';
import { PrayerDay } from '../domain/types';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PRAYER_LABEL: Record<AlertPrayer, string> = { fajr: 'Fadschr', dhuhr: 'Zuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Ischa' };

/** Gebet: Zeiten des Tages, nächstes Gebet groß im Kopf. Zeiten sind berechnet (README, Abschnitt 9). */
export function PrayerScreen() {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const { settings, update } = useSettings();
  const place = placeById(settings.placeId);
  const at = useMemo(() => ({ lat: place.lat, lon: place.lon }), [place.lat, place.lon]);
  const insets = useSafeAreaInsets();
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

  const modeOptions: { value: AlertMode; label: string }[] = [
    { value: 'off', label: 'Aus' }, { value: 'silent', label: 'Lautlos (nur Hinweis)' }, { value: 'vibrate', label: 'Nur Vibration' }, { value: 'sound', label: 'Mit Ton' },
    ...(adhanAvailable ? [{ value: 'adhan' as AlertMode, label: 'Adhan' }] : []),
  ];
  const modes = ALERT_PRAYERS.map((p) => settings.alerts[p]);
  const same = modes.every((m) => m === modes[0]);
  const allValue: AlertMode | 'mixed' = same ? modes[0] : 'mixed';
  const allOptions = same ? modeOptions : [{ value: 'mixed' as AlertMode, label: 'Gemischt' }, ...modeOptions];
  const apply = async (next: typeof settings) => {
    update(() => next);
    try {
      const r = await syncPrayerAlerts(api, next, true);
      if (r === 'denied') toast.notify('Benachrichtigungen sind für die App ausgeschaltet. Bitte in den Handy-Einstellungen erlauben.');
    } catch { toast.notify('Die Erinnerungen konnten nicht eingeplant werden. Bitte später erneut versuchen.'); }
  };
  const setAll = (m: AlertMode) => { if ((m as string) !== 'mixed') void apply({ ...settings, alerts: { fajr: m, dhuhr: m, asr: m, maghrib: m, isha: m } }); };
  const setOne = (p: AlertPrayer, m: AlertMode) => void apply({ ...settings, alerts: { ...settings.alerts, [p]: m } });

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
        <Text v="small" color={colors.onHeaderSoft}>{place.name}, Berlin · berechnete Gebetszeiten</Text>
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
      <View style={{ gap: 8 }}>
        <SectionTitle>Erinnerungen</SectionTitle>
        {!alertsSupported ? <Notice text="Erinnerungen gibt es in der App auf dem Handy, nicht im Browser." /> : (
          <Card style={{ gap: 14 }}>
            <Select label="Für alle Gebete" value={allValue} options={allOptions} onChange={(m) => setAll(m as AlertMode)} />
            {ALERT_PRAYERS.map((p) => (
              <Select key={p} label={PRAYER_LABEL[p]} value={settings.alerts[p]} options={modeOptions} onChange={(m) => setOne(p, m)} />
            ))}
            <Text v="caption" color={colors.muted}>Die Erinnerungen laufen auf dem Handy und brauchen keine Verbindung. Auf dem iPhone gibt es nur „mit Ton“ oder „ohne Ton“; die Vibration folgt dort den Systemeinstellungen.</Text>
          </Card>
        )}
        <Button label="Gebetsrichtung (Qibla)" kind="outline" icon="pin" onPress={() => nav.push({ name: 'qibla' })} />
      </View>
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: space.lg }}>
        Berechnet nach der Methode der Muslimischen Weltliga für Berlin. Kleine Abweichungen zum Gebetsplan der Gemeinde sind möglich; maßgeblich ist der Aushang.
      </Text>
    </Screen>
  );
}
