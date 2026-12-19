import React, { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../auth/session';
import { MonthColumns } from '../components/charts';
import { useToast } from '../components/feedback';
import { Screen, SubHeader } from '../components/Screen';
import { Badge, Button, Card, ConfirmDialog, Empty, ErrorState, Field, Group, Loading, Notice, Row, SectionTitle, Select, Text } from '../components/ui';
import { ApiError } from '../data/api';
import { useLoad } from '../data/useLoad';
import { formatCount } from '../domain/challenges';
import { formatCents, parseEuroToCents } from '../domain/format';
import { SUPPORTER_VIA_LABEL, supporterInputError } from '../domain/support';
import { parseDateInput, todayKey } from '../domain/time';
import type { Supporter, SupporterVia } from '../domain/types';
import { monthAverage, monthLabel, monthShort } from '../domain/usage';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { space } from '../theme';
import { useTheme } from '../theme/appearance';

type Period = '6' | '12' | '24';
const PERIODS: { value: Period; label: string }[] = [{ value: '6', label: 'Letzte 6 Monate' }, { value: '12', label: 'Letzte 12 Monate' }, { value: '24', label: 'Letzte 24 Monate' }];
type Metric = 'active' | 'sum';
const METRICS: { value: Metric; label: string }[] = [{ value: 'active', label: 'Aktive Unterstützer' }, { value: 'sum', label: 'Summe pro Monat in Euro' }];
const VIAS: SupporterVia[] = ['standingOrder', 'webform', 'other'];

/** „TT.MM.JJJJ“ ↔ „JJJJ-MM-TT“. */
const toKey = (s: string) => { const d = parseDateInput(s); return d ? `${d[0]}-${String(d[1] + 1).padStart(2, '0')}-${String(d[2]).padStart(2, '0')}` : null; };
const toInput = (k: string | null) => (k ? `${k.slice(8, 10)}.${k.slice(5, 7)}.${k.slice(0, 4)}` : '');

/**
 * Verwaltung › Unterstützer (README, Abschnitt 21): wie viele die App freiwillig unterstützen, Summe und Verlauf.
 * Grundlage sind freiwillige Meldungen aus der App (ohne Namen, außer die Person wählt es) und Einträge der Verwaltung,
 * z. B. für bekannte Daueraufträge. Nicht mit Zahlungen abgeglichen.
 */
export function SupportStatsScreen() {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const [period, setPeriod] = useState<Period>('12');
  const [metric, setMetric] = useState<Metric>('active');
  const [editing, setEditing] = useState<Supporter | 'new' | null>(null);
  const report = useLoad(() => api.admin.supportReport(Number(period)), [api, period]);
  const r = report.data;
  const points = (r?.months ?? []).map((m) => ({ month: m.month, label: monthLabel(m.month), short: monthShort(m.month), value: metric === 'active' ? m.active : Math.round(m.monthlyCents / 100) }));
  const named = (r?.supporters ?? []).filter((x) => x.source === 'app');
  const entered = (r?.supporters ?? []).filter((x) => x.source === 'admin');

  const kpis = r ? [
    { label: 'Aktive Unterstützer', value: formatCount(r.active) },
    { label: 'Zusammen pro Monat', value: formatCents(r.monthlyCents) },
    { label: 'Im Schnitt', value: r.active ? formatCents(r.averageCents) : '–' },
  ] : [];

  return (
    <Screen header={<SubHeader title="Unterstützer" onBack={nav.pop} />} onRefresh={report.refresh} refreshing={report.refreshing}>
      <Select<Period> label="Zeitraum" value={period} options={PERIODS} onChange={setPeriod} />
      {report.loading && !r ? <Loading /> : null}
      {report.error && !r ? <ErrorState message={report.error} onRetry={report.reload} /> : null}

      {r ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {kpis.map((k) => (
              <Card key={k.label} style={{ flexGrow: 1, flexBasis: 100, padding: space.md, gap: 4 }}>
                <Text style={{ fontSize: 22, fontWeight: '700', lineHeight: 28, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${tr(k.label)}: ${k.value}`}>{k.value}</Text>
                <Text v="caption" color={colors.muted}>{k.label}</Text>
              </Card>
            ))}
          </View>

          {r.active === 0 && r.months.every((m) => m.active === 0 && m.ended === 0) ? (
            <Empty title="Noch keine Unterstützer gemeldet." hint="Meldungen aus der App und eigene Einträge erscheinen hier." />
          ) : (
            <View>
              <SectionTitle>Verlauf pro Monat</SectionTitle>
              <Card style={{ gap: space.md }}>
                <Select<Metric> label="Kennzahl" value={metric} options={METRICS} onChange={setMetric} />
                <MonthColumns key={metric} title={tr(METRICS.find((m) => m.value === metric)!.label)} points={points} average={monthAverage(points)} />
                <Text v="caption" color={colors.muted}>{tr('Neu im Zeitraum: {0} · beendet: {1}', r.months.reduce((a, m) => a + m.started, 0), r.months.reduce((a, m) => a + m.ended, 0))}</Text>
              </Card>
            </View>
          )}

          <View>
            <SectionTitle>Woher die Zahlen kommen</SectionTitle>
            <Group>
              <Row icon="lock" label="Aus der App, ohne Namen" value={formatCount(r.anonymous)} />
              <Row icon="user" label="Aus der App, mit Namen" value={formatCount(r.fromApp - r.anonymous)} />
              <Row icon="edit" label="Von der Verwaltung eingetragen" value={formatCount(r.fromAdmin)} />
              <Row icon="bank" label="Per Dauerauftrag" value={formatCount(r.byVia.standingOrder ?? 0)} />
              <Row icon="heart" label="Über das Spendenformular" value={formatCount(r.byVia.webform ?? 0)} last={!r.byVia.other} />
              {r.byVia.other ? <Row icon="info" label="Anderer Weg" value={formatCount(r.byVia.other)} last /> : null}
            </Group>
          </View>

          <View>
            <SectionTitle right={<Text v="small" color={colors.muted}>{formatCount(named.length)}</Text>}>Mit Namen gemeldet</SectionTitle>
            {named.length === 0 ? <Text v="small" color={colors.muted} style={{ marginHorizontal: 4 }}>Niemand hat bisher gewählt, mit Namen zu melden.</Text> : (
              <Group>{named.map((x, k) => <SupporterRow key={`${x.name}-${x.startedOn}-${k}`} s={x} last={k === named.length - 1} />)}</Group>
            )}
          </View>

          <View>
            <SectionTitle right={<Text v="small" color={colors.muted}>{formatCount(entered.length)}</Text>}>Von der Verwaltung eingetragen</SectionTitle>
            {entered.length > 0 ? <Group>{entered.map((x, k) => <SupporterRow key={x.id ?? k} s={x} last={k === entered.length - 1} onPress={() => setEditing(x)} />)}</Group> : null}
            {editing ? <SupporterForm initial={editing === 'new' ? null : editing} onDone={(msg) => { setEditing(null); if (msg) toast.notify(msg); report.refresh(); }} /> : (
              <Button label="Unterstützer eintragen" kind="outline" icon="plus" onPress={() => setEditing('new')} style={{ marginTop: 8 }} />
            )}
          </View>

          <Notice icon="info" text="Die Zahlen beruhen auf freiwilligen Meldungen aus der App und auf Einträgen der Verwaltung. Sie sind nicht mit den Zahlungen abgeglichen; wer selbst meldet und zusätzlich eingetragen wird, zählt doppelt. Ohne Zustimmung speichert die App keinen Namen und keine Geräte-Kennung." />
        </>
      ) : null}
    </Screen>
  );

  function SupporterRow({ s, last, onPress }: { s: Supporter; last: boolean; onPress?: () => void }) {
    const meta = [formatCents(s.amountCents) + ' ' + tr('im Monat'), tr(SUPPORTER_VIA_LABEL[s.via]), tr('seit {0}', toInput(s.startedOn))].join(' · ');
    return (
      <Row label={s.name || tr('Ohne Bezeichnung')} last={last} onPress={onPress}
        badges={<>{s.endedOn ? <Badge label={tr('beendet {0}', toInput(s.endedOn))} tone="muted" /> : <Badge label={tr('aktiv')} tone="ok" />}<Text v="caption" color={colors.muted}>{meta}</Text></>} />
    );
  }

  function SupporterForm({ initial, onDone }: { initial: Supporter | null; onDone: (msg: string | null) => void }) {
    const [amount, setAmount] = useState(initial ? (initial.amountCents / 100).toFixed(2).replace('.', ',') : '');
    const [via, setVia] = useState<SupporterVia>(initial?.via ?? 'standingOrder');
    const [start, setStart] = useState(toInput(initial?.startedOn ?? todayKey()));
    const [end, setEnd] = useState(toInput(initial?.endedOn ?? null));
    const [label, setLabel] = useState(initial?.name ?? '');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(false);

    const save = async () => {
      const cents = parseEuroToCents(amount);
      const startedOn = toKey(start);
      const endedOn = end.trim() ? toKey(end) : null;
      if (!startedOn) { setError(tr('Bitte den Beginn als Datum wie 01.12.2026 eingeben.')); return; }
      if (end.trim() && !endedOn) { setError(tr('Bitte das Ende als Datum wie 01.12.2026 eingeben.')); return; }
      const input = { amountCents: cents ?? 0, via, startedOn, endedOn, label: label.trim() };
      const err = supporterInputError(input, todayKey());
      if (err) { setError(tr(err)); return; }
      setBusy(true); setError(null);
      try {
        if (initial?.id) await api.admin.updateSupporter(initial.id, input); else await api.admin.addSupporter(input);
        onDone(tr('Gespeichert.'));
      } catch (e) { setError(e instanceof ApiError ? e.message : tr('Speichern hat nicht geklappt.')); } finally { setBusy(false); }
    };
    const remove = async () => {
      setConfirm(false);
      if (!initial?.id) return;
      setBusy(true);
      try { await api.admin.deleteSupporter(initial.id); onDone(tr('Eintrag gelöscht.')); } catch (e) { setError(e instanceof ApiError ? e.message : tr('Löschen hat nicht geklappt.')); setBusy(false); }
    };

    return (
      <Card style={{ gap: 12, marginTop: 8 }}>
        <Text v="h3">{initial ? 'Eintrag ändern' : 'Unterstützer eintragen'}</Text>
        <Field label="Betrag pro Monat in Euro" value={amount} onChangeText={setAmount} keyboard="numeric" placeholder="1,99" hint="Ab 1,99 € im Monat" />
        <Select<SupporterVia> label="Zahlungsweg" value={via} options={VIAS.map((v) => ({ value: v, label: SUPPORTER_VIA_LABEL[v] }))} onChange={setVia} />
        <Field label="Seit (TT.MM.JJJJ)" value={start} onChangeText={setStart} keyboard="numeric" placeholder="01.12.2026" />
        <Field label="Beendet am (leer = läuft)" value={end} onChangeText={setEnd} keyboard="numeric" placeholder="31.12.2026" />
        <Field label="Bezeichnung (freiwillig)" value={label} onChangeText={setLabel} maxLength={80} autoCapitalize="words" hint="Zum Beispiel Initialen. Ein voller Name ist nicht nötig." />
        {error ? <Text v="small" color={colors.error}>{error}</Text> : null}
        <Button label="Speichern" busy={busy} onPress={() => void save()} />
        {initial ? <Button label="Eintrag löschen" kind="danger" disabled={busy} onPress={() => setConfirm(true)} /> : null}
        <Button label="Abbrechen" kind="text" disabled={busy} onPress={() => onDone(null)} />
        <ConfirmDialog visible={confirm} title={tr('Eintrag löschen?')} message={tr('Der Eintrag verschwindet auch aus dem Verlauf der vergangenen Monate. Zum Beenden besser „Beendet am“ ausfüllen.')} confirmLabel={tr('Löschen')} onConfirm={() => void remove()} onCancel={() => setConfirm(false)} />
      </Card>
    );
  }
}
