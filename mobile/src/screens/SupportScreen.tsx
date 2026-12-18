import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../auth/session';
import { useToast } from '../components/feedback';
import { Icon, IconName } from '../components/Icon';
import { Screen, SubHeader } from '../components/Screen';
import { Button, Card, ErrorState, Field, Loading, Text } from '../components/ui';
import { useSettings } from '../data/settings';
import { supportPayments } from '../data/support';
import { useLoad } from '../data/useLoad';
import { formatCents, parseEuroToCents } from '../domain/format';
import { endSupport, startSupport, SUPPORT_REFERENCE, SUPPORT_TIERS, supportAmountError } from '../domain/support';
import { formatDate, todayKey } from '../domain/time';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space } from '../theme';
import { useTheme } from '../theme/appearance';

const REASONS: { icon: IconName; text: string }[] = [
  { icon: 'globe', text: 'Server, Speicher und Mitteilungen laufen jeden Tag.' },
  { icon: 'gear', text: 'Neue Funktionen und Pflege der App.' },
  { icon: 'book', text: 'Gebetszeiten, Koran und Inhalte bleiben für alle frei.' },
];

/**
 * Freiwillige Unterstützung der App (README, Abschnitt 21): monatlich ab 1,99 €, nichts wird gesperrt.
 * Der Zahlungsweg kommt austauschbar aus `data/support.ts`; die App selbst bewegt kein Geld.
 */
export function SupportScreen() {
  const { colors } = useTheme();
  const { api } = useSession();
  const nav = useNav();
  const toast = useToast();
  const { settings, update } = useSettings();
  const s = settings.support;
  const info = useLoad(() => api.info(), [api]);
  const [preset, setPreset] = useState<number | 'other'>(SUPPORT_TIERS[0]);
  const [other, setOther] = useState('');
  const [editing, setEditing] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const cents = preset === 'other' ? parseEuroToCents(other) : preset;
  const amountError = supportAmountError(cents);
  const ok = amountError === null;
  const showForm = !s.active || editing;

  const begin = async () => {
    if (!ok) return;
    setBusy(true);
    try {
      const r = await supportPayments.begin(cents as number);
      if (r.type === 'open') nav.push(r.route);
      else if (r.type === 'done') { update((x) => ({ ...x, support: startSupport(x.support, cents as number, r.via, todayKey()) })); setEditing(false); toast.notify('Vielen Dank für deine Unterstützung!'); }
      else toast.notify(r.message);
    } catch { toast.notify('Das hat nicht geklappt. Bitte später erneut versuchen.'); } finally { setBusy(false); }
  };
  const standingOrderDone = () => {
    if (!ok) { toast.notify(amountError ?? 'Bitte einen Betrag wählen.'); return; }
    update((x) => ({ ...x, support: startSupport(x.support, cents as number, 'standingOrder', todayKey()) }));
    setEditing(false); setBankOpen(false);
    toast.notify('Vielen Dank für deine Unterstützung!');
  };
  const copy = async (label: string, value: string) => {
    try { await Clipboard.setStringAsync(value); toast.notify(tr('{0} kopiert.', tr(label))); } catch { toast.notify('Kopieren hat nicht geklappt.'); }
  };
  const tile = (on: boolean) => ({ flexBasis: '30%' as const, flexGrow: 1, minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: on ? colors.fill : colors.border, backgroundColor: on ? colors.fill : colors.card, alignItems: 'center' as const, justifyContent: 'center' as const });
  const i = info.data;

  return (
    <Screen header={<SubHeader title="App unterstützen" onBack={nav.pop} />}>
      <View style={{ backgroundColor: colors.tint, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.tintBorder, padding: space.lg, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="heart" size={24} color={colors.tintInk} fill={colors.tintBorder} />
          <Text v="h2" accessibilityRole="header" color={colors.tintStrong} style={{ flex: 1, fontSize: 19 }}>Die App bleibt kostenlos</Text>
        </View>
        <Text v="body" color={colors.tintStrong}>Alles in der App ist und bleibt für alle frei, nichts wird gesperrt. Eine Unterstützung ist freiwillig. Aber es wäre schön, wenn du die App mit einem kleinen monatlichen Beitrag unterstützt, wenn es dir möglich ist.</Text>
        <View style={{ gap: 6 }}>
          {REASONS.map((r) => (
            <View key={r.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name={r.icon} size={18} color={colors.tintInk} />
              <Text v="small" color={colors.tintStrong} style={{ flex: 1 }}>{r.text}</Text>
            </View>
          ))}
        </View>
        <Text v="small" color={colors.tintInk} style={{ fontWeight: '600' }}>Möge Allah es dir vergelten.</Text>
      </View>

      {s.active ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="check" size={22} color={colors.success} />
            <Text v="h3" style={{ flex: 1 }}>{tr('Danke! Du unterstützt die App mit {0} im Monat.', formatCents(s.amountCents ?? 0))}</Text>
          </View>
          {s.since ? <Text v="small" color={colors.muted}>{tr('Seit {0}', formatDate(`${s.since}T12:00:00Z`))}</Text> : null}
          <Text v="small" color={colors.textSoft}>{s.via === 'standingOrder' ? 'Den Dauerauftrag änderst oder beendest du in deinem Online-Banking.' : supportPayments.cancelNote}</Text>
          {!editing ? <Button label="Betrag ändern" kind="outline" onPress={() => setEditing(true)} /> : null}
          <Button label="Ich unterstütze nicht mehr" kind="text" onPress={() => { update((x) => ({ ...x, support: endSupport(x.support) })); setEditing(false); }}
            accessibilityLabel="Vermerk „Ich unterstütze“ auf diesem Gerät entfernen" />
        </Card>
      ) : null}

      {showForm ? (
        <Card style={{ gap: 12 }}>
          <Text v="h2" accessibilityRole="header" style={{ fontSize: 19 }}>Monatlicher Beitrag</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SUPPORT_TIERS.map((v) => (
              <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: preset === v }} accessibilityLabel={tr('{0} im Monat', formatCents(v))} onPress={() => setPreset(v)} style={tile(preset === v)}>
                <Text style={{ fontSize: 16, fontWeight: '600' }} color={preset === v ? colors.onFill : colors.text}>{formatCents(v)}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: preset === 'other' }} accessibilityLabel={tr('Anderer Betrag')} onPress={() => setPreset('other')}
            style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderStyle: preset === 'other' ? 'solid' : 'dashed', borderColor: preset === 'other' ? colors.fill : colors.tintBorder, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '500' }} color={colors.textSoft}>Anderer Betrag</Text>
          </Pressable>
          {preset === 'other' ? <Field label="Betrag pro Monat in Euro" value={other} onChangeText={setOther} keyboard="numeric" placeholder="3,50" error={other ? amountError : null} hint="Ab 1,99 € im Monat" /> : null}
          <Text v="small" color={colors.textSoft}>Jeden Monat, jederzeit kündbar. Freiwillig: Die App funktioniert ohne Unterstützung genauso.</Text>
          <Button label={ok ? tr('Mit {0} im Monat unterstützen', formatCents(cents as number)) : 'Unterstützen'} kind="accent" icon="heart" disabled={!ok} busy={busy} onPress={() => void begin()} style={{ minHeight: 52 }} />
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
              <Text v="small" color={colors.textSoft}>Richte in deinem Online-Banking einen monatlichen Dauerauftrag ein. Ohne Gebühren, du behältst alles selbst in der Hand.</Text>
              {info.loading && !i ? <Loading /> : null}
              {info.error && !i ? <ErrorState message={info.error} onRetry={info.reload} /> : null}
              {i && i.iban ? (
                <>
                  {ok ? <CopyRow label="Betrag pro Monat" value={formatCents(cents as number)} onCopy={() => void copy('Betrag', ((cents as number) / 100).toFixed(2).replace('.', ','))} /> : null}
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

      <Text v="caption" color={colors.muted} style={{ textAlign: 'center', paddingHorizontal: space.lg }}>Die App speichert nur auf diesem Handy, dass du unterstützt, damit sie dich nicht mehr darauf hinweist. Zahlungsdaten sieht die App nicht.</Text>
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
