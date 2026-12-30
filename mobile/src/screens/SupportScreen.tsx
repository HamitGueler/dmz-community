import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { AmountSlider } from '../components/AmountSlider';
import { useToast } from '../components/feedback';
import { Icon } from '../components/Icon';
import { Screen, SubHeader } from '../components/Screen';
import { Button, Card, ErrorState, Loading, Select, Text } from '../components/ui';
import { useSettings } from '../data/settings';
import { supportPayments } from '../data/support';
import { useLoad } from '../data/useLoad';
import { formatCents } from '../domain/format';
import { endSupport, nearestStep, newPledgeId, setReport, startSupport, SUPPORT_REFERENCE, SUPPORT_STEPS, SupportReport } from '../domain/support';
import { formatDate, todayKey } from '../domain/time';
import { useLang } from '../i18n';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';

/** Sure 99, Vers 7 (az-Zalzala): Arabisch nach Quran.com (Uthmani), Übersetzungen Bubenheim/Elyas und Diyanet. */
const VERSE = {
  ar: 'فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُۥ',
  de: 'Wer nun im Gewicht eines Stäubchens Gutes tut, wird es sehen.',
  tr: 'Kim zerre kadar iyilik yapmışsa onu görür.',
};

const REPORT_LABEL: Record<SupportReport, string> = { anon: 'Ohne Namen melden', named: 'Mit meinem Namen melden', off: 'Nicht melden' };

/**
 * Freiwillige Unterstützung der App (README, Abschnitt 21): kurzer Text mit 1,99 € als Beispiel, Vers, Schieberegler
 * für den Monatsbetrag. Nichts wird gesperrt. Der Zahlungsweg kommt austauschbar aus `data/support.ts`.
 */
export function SupportScreen() {
  const { colors } = useTheme();
  const { api, profile } = useSession();
  const nav = useNav();
  const toast = useToast();
  const lang = useLang();
  const { settings, update } = useSettings();
  const s = settings.support;
  const info = useLoad(() => api.info(), [api]);
  const [step, setStep] = useState(() => nearestStep(s.amountCents));
  const [editing, setEditing] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const cents = SUPPORT_STEPS[step];
  const showForm = !s.active || editing;
  const reportOptions = (profile ? (['anon', 'named', 'off'] as SupportReport[]) : (['anon', 'off'] as SupportReport[])).map((v) => ({ value: v, label: REPORT_LABEL[v] }));
  const report: SupportReport = !profile && s.report === 'named' ? 'anon' : s.report;

  const begin = async () => {
    setBusy(true);
    try {
      const r = await supportPayments.begin(cents);
      if (r.type === 'open') nav.push(r.route);
      else if (r.type === 'done') { update((x) => ({ ...x, support: startSupport(x.support, cents, r.via, todayKey(), newPledgeId()) })); setEditing(false); toast.notify('Vielen Dank für deine Unterstützung!'); }
      else toast.notify(r.message);
    } catch { toast.notify('Das hat nicht geklappt. Bitte später erneut versuchen.'); } finally { setBusy(false); }
  };
  const standingOrderDone = () => {
    update((x) => ({ ...x, support: startSupport(x.support, cents, 'standingOrder', todayKey(), newPledgeId()) }));
    setEditing(false); setBankOpen(false);
    toast.notify('Vielen Dank für deine Unterstützung!');
  };
  const copy = async (label: string, value: string) => {
    try { await Clipboard.setStringAsync(value); toast.notify(tr('{0} kopiert.', tr(label))); } catch { toast.notify('Kopieren hat nicht geklappt.'); }
  };
  const i = info.data;
  const translation = lang === 'tr' ? VERSE.tr : lang === 'ar' ? null : VERSE.de;

  return (
    <Screen header={<SubHeader title="App unterstützen" onBack={nav.pop} />}>
      <View style={{ backgroundColor: colors.tint, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.tintBorder, padding: space.lg, gap: 6 }}>
        <Text arabic color={colors.tintStrong} style={{ fontSize: 24, lineHeight: 44, textAlign: 'center', writingDirection: 'rtl' }}>{VERSE.ar}</Text>
        {translation ? <Text v="bodyLg" color={colors.tintStrong} style={{ fontStyle: 'italic', textAlign: 'center' }}>{`„${translation}“`}</Text> : null}
        <Text v="caption" color={colors.tintInk} style={{ fontWeight: '600', textAlign: 'center' }}>{tr('Sure {0}, Vers {1}', 99, 7)}</Text>
      </View>

      <Card style={{ gap: 10 }}>
        <Text v="h2" accessibilityRole="header" style={{ fontSize: 19 }}>Die App bleibt kostenlos</Text>
        <Text v="body" color={colors.textSoft}>Wenn du magst, unterstütze die App freiwillig mit einem kleinen Betrag im Monat, zum Beispiel 1,99 €. Wir freuen uns über jeden Beitrag, auch über einen kleinen.</Text>
      </Card>

      {s.active ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="check" size={22} color={colors.success} />
            <Text v="h3" style={{ flex: 1 }}>{tr('Danke! Du unterstützt die App mit {0} im Monat.', formatCents(s.amountCents ?? 0))}</Text>
          </View>
          {s.since ? <Text v="small" color={colors.muted}>{tr('Seit {0}', formatDate(`${s.since}T12:00:00Z`))}</Text> : null}
          <Text v="small" color={colors.textSoft}>{s.via === 'standingOrder' ? 'Den Dauerauftrag änderst oder beendest du in deinem Online-Banking.' : supportPayments.cancelNote}</Text>
          {!editing ? <Button label="Betrag ändern" kind="outline" onPress={() => { setStep(nearestStep(s.amountCents)); setEditing(true); }} /> : null}
          <Button label="Ich unterstütze nicht mehr" kind="text" onPress={() => { update((x) => ({ ...x, support: endSupport(x.support) })); setEditing(false); }}
            accessibilityLabel="Vermerk „Ich unterstütze“ auf diesem Gerät entfernen" />
        </Card>
      ) : null}

      {showForm ? (
        <Card style={{ gap: 12 }}>
          <View style={{ alignItems: 'center', gap: 2 }} accessible accessibilityLabel={tr('{0} im Monat', formatCents(cents))}>
            <Text style={{ fontSize: 34, lineHeight: 42, fontWeight: '700' }} color={colors.brand}>{formatCents(cents)}</Text>
            <Text v="small" color={colors.muted}>im Monat</Text>
          </View>
          <AmountSlider index={step} count={SUPPORT_STEPS.length} onChange={setStep} format={(k) => formatCents(SUPPORT_STEPS[k])} label="Betrag pro Monat" />
          <Button label={tr('Mit {0} im Monat unterstützen', formatCents(cents))} kind="accent" icon="heart" busy={busy} onPress={() => void begin()} style={{ minHeight: 52 }} />
          <Text v="caption" color={colors.muted}>{supportPayments.payNote}</Text>
        </Card>
      ) : null}

      {showForm ? (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: bankOpen }} accessibilityLabel={tr('Lieber per Dauerauftrag')} onPress={() => setBankOpen((o) => !o)}
            style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg }}>
            <Icon name="bank" size={20} color={colors.textSoft} />
            <Text v="bodyLg" style={{ fontWeight: '600', flex: 1 }}>Lieber per Dauerauftrag</Text>
            <View style={{ transform: [{ rotate: bankOpen ? '180deg' : '0deg' }] }}><Icon name="chevronDown" size={18} color={colors.muted} /></View>
          </Pressable>
          {bankOpen ? (
            <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: 8 }}>
              {info.loading && !i ? <Loading /> : null}
              {info.error && !i ? <ErrorState message={info.error} onRetry={info.reload} /> : null}
              {i && i.iban ? (
                <>
                  <CopyRow label="Betrag pro Monat" value={formatCents(cents)} onCopy={() => void copy('Betrag', (cents / 100).toFixed(2).replace('.', ','))} />
                  <CopyRow label="Empfänger" value={i.accountHolder ?? i.name} onCopy={() => void copy('Empfänger', i.accountHolder ?? i.name)} />
                  <CopyRow label="IBAN" value={i.iban} onCopy={() => void copy('IBAN', i.iban!)} />
                  <CopyRow label="Verwendungszweck" value={SUPPORT_REFERENCE} onCopy={() => void copy('Verwendungszweck', SUPPORT_REFERENCE)} />
                  <Button label="Dauerauftrag ist eingerichtet" kind="outline" icon="check" onPress={standingOrderDone} />
                </>
              ) : i ? <Text v="body" color={colors.textSoft}>Die Bankverbindung wird bald hier eingetragen.</Text> : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      <View style={{ gap: 6 }}>
        <Select label="Statistik der Verwaltung" value={report} options={reportOptions}
          onChange={(v) => update((x) => ({ ...x, support: setReport(x.support, v, newPledgeId()) }))} />
        <Text v="caption" color={colors.muted} style={{ marginHorizontal: 4 }}>{report === 'named' ? 'Die Verwaltung sieht deinen Namen, den Betrag und seit wann. Zahlungsdaten sieht niemand in der App.' : report === 'anon' ? 'Gemeldet werden nur Betrag und Zahlungsweg, ohne Namen und ohne Geräte-Kennung.' : 'Die Verwaltung erfährt über die App nichts von deiner Unterstützung.'}</Text>
      </View>
    </Screen>
  );

  function CopyRow({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceMuted, borderRadius: radius.md, paddingStart: 12 }}>
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Text v="caption" color={colors.muted}>{label}</Text>
          <Text selectable style={{ fontSize: 15, fontWeight: '600' }}>{value}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('{0} kopieren', tr(label))} onPress={onCopy} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="copy" size={20} color={colors.brand} />
        </Pressable>
      </View>
    );
  }
}
