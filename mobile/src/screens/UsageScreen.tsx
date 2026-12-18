import React, { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Donut, MonthColumns, Sparkline } from '../components/charts';
import { Icon } from '../components/Icon';
import { Screen, SubHeader } from '../components/Screen';
import { Badge, Button, Card, ConfirmDialog, Empty, ErrorState, Loading, Notice, SectionTitle, Select, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { formatCount } from '../domain/challenges';
import { formatDate } from '../domain/time';
import { areaShares, groupTotals, isEmptyReport, monthAverage, monthLabel, monthSeries, monthTrend, totalOf, usageLabel, UsageEvent } from '../domain/usage';
import { useNav } from '../navigation/navigation';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';
import { tr } from '../i18n/lang';

type Period = '3' | '6' | '12' | '24';
const PERIODS: { value: Period; label: string }[] = [
  { value: '3', label: 'Letzte 3 Monate' }, { value: '6', label: 'Letzte 6 Monate' },
  { value: '12', label: 'Letzte 12 Monate' }, { value: '24', label: 'Letzte 24 Monate' },
];

/** Einfacher waagerechter Balken; `share` 0–1. */
function Bar({ share }: { share: number }) {
  const { colors } = useTheme();
  return (
    <View accessible={false} style={{ height: 10, borderRadius: 5, backgroundColor: colors.track, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round(Math.max(share > 0 ? 0.02 : 0, share) * 100)}%`, height: '100%', borderRadius: 5, backgroundColor: colors.progress }} />
    </View>
  );
}

/** Zeile mit Bezeichnung, Zahl, kleinem Verlauf der abgeschlossenen Monate und Balken darunter (Länge relativ zum stärksten im Bereich). */
function BarRow({ label, value, share, series }: { label: string; value: number; share: number; series: number[] }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={`${tr(label)}: ${formatCount(value)}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Text v="body" style={{ flex: 1 }}>{label}</Text>
        {/* Bei sehr großer Schrift reicht der Platz nicht; die Zahl bleibt, der Mini-Verlauf entfällt. */}
        {fontScale <= 1.3 && value > 0 ? <Sparkline values={series.length > 2 ? series.slice(0, -1) : series} /> : null}
        <Text v="body" style={{ fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 36, textAlign: 'right' }}>{formatCount(value)}</Text>
      </View>
      <Bar share={share} />
    </View>
  );
}

/** Kennzahlen, die das Säulendiagramm zeigen kann (Auswahlfeld). */
const CHART_EVENTS: UsageEvent[] = ['appOpen', 'postView', 'campaignView', 'linkOpen', 'donateOpen', 'quranOpen', 'quranPage', 'duaView', 'prayerView', 'calendarView', 'pollVote', 'challengeEntry', 'reaction'];
const CHART_OPTIONS = CHART_EVENTS.map((id) => ({ value: id, label: usageLabel(id) }));

const KPIS: { id: UsageEvent; label: string }[] = [
  { id: 'appOpen', label: 'App geöffnet' }, { id: 'postView', label: 'Beiträge angesehen' }, { id: 'quranOpen', label: 'Koran geöffnet' },
];

/**
 * Nutzung (nur Admin, README Abschnitt 20): anonyme Zähler der App, damit die Verwaltung den Mehrwert sieht.
 * Zeitraum wählbar; Kennzahlen mit Trend, Säulen je Monat (Kennzahl wählbar) mit Durchschnitt, Ring mit Anteilen nach
 * Bereich, alle Ereignisse nach Bereichen mit Mini-Verlauf und die meistgesehenen Beiträge. Diagramme: components/charts.tsx (D3).
 */
export function UsageScreen() {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const [period, setPeriod] = useState<Period>('6');
  const q = useLoad(() => api.admin.usage(Number(period)), [api, period]);
  const [confirm, setConfirm] = useState(false);
  const [metric, setMetric] = useState<UsageEvent>('appOpen');
  const r = q.data;

  const clear = async () => {
    setConfirm(false);
    try { await api.admin.clearUsage(); toast.notify('Statistik zurückgesetzt.'); q.reload(); }
    catch (e) { toast.notify(e instanceof ApiError ? e.message : 'Das hat nicht geklappt.'); }
  };

  const points = r ? monthSeries(r.months, metric) : [];
  const shares = r ? areaShares(r) : [];
  return (
    <Screen header={<SubHeader title="Nutzung" onBack={nav.pop} />} onRefresh={q.refresh} refreshing={q.refreshing} gap={18}>
      <View style={{ paddingTop: 10 }}>
        <Select<Period> label="Zeitraum" value={period} options={PERIODS} onChange={setPeriod} />
      </View>
      {q.loading && !r ? <Loading /> : null}
      {q.error && !r ? <ErrorState message={q.error} onRetry={q.reload} /> : null}
      {r && isEmptyReport(r) ? <Empty title="Noch keine Zahlen." hint="Sobald die App genutzt wird, erscheinen hier die Zähler." /> : null}

      {r && !isEmptyReport(r) ? (
        <>
          <Text v="caption" color={colors.muted} style={{ marginHorizontal: 4, marginTop: -8 }}>{tr('{0} bis {1}', formatDate(`${r.from}T12:00:00Z`), formatDate(`${r.to}T12:00:00Z`))}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {KPIS.map((k) => {
              const v = totalOf(r, k.id);
              const t = monthTrend(r.months, k.id);
              const trendText = t ? `${t.pct > 0 ? '↑ +' : t.pct < 0 ? '↓ ' : '→ '}${t.pct} %` : null;
              return (
                <Card key={k.id} style={{ flexGrow: 1, flexBasis: 100, padding: space.md, gap: 4 }}>
                  <Text style={{ fontSize: 22, fontWeight: '700', lineHeight: 28, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${tr(k.label)}: ${formatCount(v)}`}>{formatCount(v)}</Text>
                  <Text v="caption" color={colors.muted}>{k.label}</Text>
                  {t && trendText ? (
                    <View accessible accessibilityLabel={tr('{0} gegenüber dem Vormonat ({1})', `${t.pct > 0 ? '+' : ''}${t.pct} %`, monthLabel(t.month))} style={{ alignSelf: 'flex-start' }}>
                      <Badge label={trendText} tone={t.pct > 0 ? 'ok' : 'muted'} />
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
          <Text v="caption" color={colors.muted} style={{ marginHorizontal: 4, marginTop: -10 }}>Pfeil: letzter abgeschlossener Monat gegenüber dem davor.</Text>

          <View>
            <SectionTitle>Verlauf pro Monat</SectionTitle>
            <Card style={{ gap: space.md }}>
              <Select<UsageEvent> label="Kennzahl" value={metric} options={CHART_OPTIONS} onChange={setMetric} />
              <MonthColumns key={metric} title={tr(usageLabel(metric))} points={points} average={monthAverage(points)} />
            </Card>
          </View>

          {shares.some((x) => x.value > 0) ? (
            <View>
              <SectionTitle>Anteile nach Bereich</SectionTitle>
              <Card style={{ gap: space.sm }}>
                <Donut centerLabel="Aktionen" slices={shares.map((x) => ({ key: x.group, label: x.group, value: x.value, share: x.share }))} />
                <Text v="caption" color={colors.muted}>Alle Aktionen im Zeitraum ohne App-Öffnungen. Koranseiten zählen hier nicht einzeln, sondern über „Koran geöffnet“.</Text>
              </Card>
            </View>
          ) : null}

          {groupTotals(r).map((g) => (
            <View key={g.group}>
              <SectionTitle>{g.group}</SectionTitle>
              <Card style={{ gap: space.md }}>
                {g.rows.map((x) => <BarRow key={x.id} label={x.label} value={x.value} share={x.share} series={x.series} />)}
              </Card>
            </View>
          ))}

          {r.top.length > 0 ? (
            <View>
              <SectionTitle>Meistgesehen im Zeitraum</SectionTitle>
              <Card style={{ gap: 0, paddingVertical: 4 }}>
                {r.top.map((t, i) => (
                  <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={tr('{0}: {1} Aufrufe, {2} Links geöffnet', t.title, t.views, t.opens)}
                    onPress={() => nav.push(t.kind === 'post' ? { name: 'postDetail', id: t.id } : { name: 'campaignDetail', id: t.id })}
                    style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.divider }}>
                    <View style={{ width: 28, height: 28, borderRadius: radius.pill, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
                      <Text v="small" color={colors.tintInk} style={{ fontWeight: '700' }}>{i + 1}</Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text v="body" style={{ fontWeight: '600' }} numberOfLines={2}>{t.title}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Badge label={t.kind === 'post' ? 'Beitrag' : 'Spendenaktion'} tone="muted" />
                        <Text v="caption" color={colors.muted}>{tr('{0} Aufrufe · {1} Links', formatCount(t.views), formatCount(t.opens))}</Text>
                      </View>
                    </View>
                    <Icon name="chevron" size={18} color={colors.muted} />
                  </Pressable>
                ))}
              </Card>
            </View>
          ) : null}
        </>
      ) : null}

      <Notice icon="lock" text="Anonym gezählt: keine Namen, keine Geräte-Kennung, keine Einzelprofile. Nur Tageszähler je Ereignis. Wer die Statistik im Profil abschaltet, wird nicht mitgezählt." />
      {r && !isEmptyReport(r) ? <Button label="Statistik zurücksetzen" kind="danger" onPress={() => setConfirm(true)} /> : null}
      <ConfirmDialog visible={confirm} title="Statistik zurücksetzen?" message="Alle Zähler werden gelöscht. Das lässt sich nicht rückgängig machen." confirmLabel="Zurücksetzen" onConfirm={clear} onCancel={() => setConfirm(false)} />
    </Screen>
  );
}
