import React, { useState } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleProp, StyleSheet, Switch as RNSwitch, Text as RNText, TextInput, TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getLang, tr } from '../i18n/lang';
import { arabicUiFonts, fonts, fontForWeight, radius, space, touch, type as typo } from '../theme';
import { choices } from '../theme/choices';
import { useTheme } from '../theme/appearance';
import { Icon, IconName } from './Icon';

type Variant = keyof typeof typo;

/** Schrift der Oberfläche: Inter, auf Arabisch Noto Sans Arabic (Wahlpunkt D in `theme/choices.ts`). */
export const uiFonts = () => (choices.arabicUi === 'noto' && getLang() === 'ar' ? arabicUiFonts : fonts);

/** Text mit der richtigen Schnittstufe; `arabic` setzt Amiri (Koran, Bittgebete, Grußformeln). */
export function Text({ v = 'body', color, style, arabic, children, ...rest }: React.ComponentProps<typeof RNText> & { v?: Variant; color?: string; arabic?: boolean }) {
  const { colors } = useTheme();
  const base = typo[v] as TextStyle;
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  const weight = flat?.fontWeight ?? base.fontWeight;
  // Feste deutsche Sätze werden hier übersetzt; zusammengesetzte Sätze übersetzt die Stelle selbst mit tr().
  const content = typeof children === 'string' ? tr(children) : Array.isArray(children) ? children.map((c) => (typeof c === 'string' ? tr(c) : c)) : children;
  const label = typeof rest.accessibilityLabel === 'string' ? { accessibilityLabel: tr(rest.accessibilityLabel) } : null;
  return (
    <RNText {...rest} {...label} style={[base, { color: color ?? colors.text, fontFamily: arabic ? fonts.arabic : fontForWeight(weight, uiFonts()) }, style, { fontWeight: undefined }]}>{content}</RNText>
  );
}

/** Rand und Schatten einer Karte nach Wahlpunkt C (`theme/choices.ts`): feiner Rand mit leichtem Schatten oder nur Schatten. */
export function useCardFrame(): ViewStyle {
  const { colors, mode } = useTheme();
  const light = mode === 'light';
  return choices.cards === 'border'
    ? { borderWidth: 1, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: light ? 0.06 : 0, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: light ? 1 : 0 }
    : { shadowColor: colors.shadow, shadowOpacity: light ? 0.1 : 0, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: light ? 2 : 0, borderWidth: light ? 0 : 1, borderColor: colors.border };
}

export function Card({ children, style, tone = 'card' }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'card' | 'muted' }) {
  const { colors } = useTheme();
  const frame = useCardFrame();
  return (
    <View style={[{ backgroundColor: tone === 'muted' ? colors.surfaceMuted : colors.card, borderRadius: radius.xl, padding: space.lg }, tone === 'muted' ? null : frame, style]}>{children}</View>
  );
}

/** Umschalter mit zwei oder drei Teilen (Koran | Bittgebete, Monat | Liste). */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const { colors, mode } = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={tr(label)} style={{ flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radius.lg, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tr(o.label)} onPress={() => onChange(o.value)}
            style={{ flex: 1, minHeight: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, backgroundColor: on ? colors.card : 'transparent',
              shadowColor: colors.shadow, shadowOpacity: on && mode === 'light' ? 0.1 : 0, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: on && mode === 'light' ? 1 : 0 }}>
            <Text style={{ fontSize: 15, fontWeight: on ? '600' : '500', textAlign: 'center' }} color={on ? colors.text : colors.muted}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Reiter mit Unterstrich (Suren | Juz | Verlauf). */
export function UnderlineTabs<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={tr(label)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tr(o.label)} onPress={() => onChange(o.value)}
            style={{ minHeight: touch, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: on ? colors.brand : 'transparent', marginBottom: -1 }}>
            <Text style={{ fontSize: 15, fontWeight: on ? '600' : '500' }} color={on ? colors.text : colors.muted}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({ label, onPress, kind = 'primary', icon, disabled, busy, style, accessibilityLabel }: {
  label: string; onPress: () => void; kind?: 'primary' | 'accent' | 'outline' | 'danger' | 'text'; icon?: IconName; disabled?: boolean; busy?: boolean;
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const look = {
    primary: { bg: colors.fill, fg: colors.onFill, border: colors.fill },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    outline: { bg: 'transparent', fg: colors.brand, border: colors.brand },
    danger: { bg: 'transparent', fg: colors.error, border: colors.border },
    text: { bg: 'transparent', fg: colors.brand, border: 'transparent' },
  }[kind];
  const off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr(accessibilityLabel ?? label)} accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off} onPress={onPress}
      style={({ pressed }) => [{ minHeight: touch, paddingHorizontal: space.xl, borderRadius: radius.lg, backgroundColor: look.bg, borderWidth: 1, borderColor: look.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: off ? 0.55 : pressed ? 0.85 : 1 }, style]}>
      {busy ? <ActivityIndicator color={look.fg} /> : icon ? <Icon name={icon} size={18} color={look.fg} /> : null}
      <Text v="h3" color={look.fg} style={{ fontWeight: '600', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

/** Auswahl-Chip (Filterleiste). */
/** `onDark`: Auswahl auf dunklem Grund (z. B. im Spendenfeld); aktiv = beige. */
export function Chip({ label, active, onPress, count, onDark }: { label: string; active: boolean; onPress: () => void; count?: number; onDark?: boolean }) {
  const { colors } = useTheme();
  const bg = onDark ? (active ? colors.accent : 'transparent') : active ? colors.fill : colors.card;
  const bd = onDark ? (active ? colors.accent : 'rgba(255,255,255,0.45)') : active ? colors.fill : colors.border;
  const fg = onDark ? (active ? '#222C33' : '#FFFFFF') : active ? colors.onFill : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={tr(label)} onPress={onPress}
      style={{ minHeight: touch, justifyContent: 'center' }}>
      <View style={{ minHeight: 40, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: 1, borderColor: bd }}>
        <Text style={{ fontWeight: active ? '600' : '500', fontSize: 14 }} color={fg}>{tr(label)}{count ? ` · ${count}` : ''}</Text>
      </View>
    </Pressable>
  );
}

export function Avatar({ text, size = 44, bg, fg }: { text: string; size?: number; bg?: string; fg?: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? colors.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontWeight: '700', fontSize: size * 0.34 }} color={fg ?? '#2F404C'}>{text}</Text>
    </View>
  );
}

export function Progress({ percent: pct, height = 8 }: { percent: number; height?: number }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height, borderRadius: height / 2, backgroundColor: colors.track, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: colors.progress, borderRadius: height / 2 }} />
    </View>
  );
}

export function Switch({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ minHeight: touch, justifyContent: 'center' }}>
      <RNSwitch accessibilityLabel={tr(label)} value={value} onValueChange={onChange} trackColor={{ true: colors.switchOn, false: colors.switchOff }} thumbColor="#FFFFFF" />
    </View>
  );
}

export function Badge({ label, tone = 'tint', icon }: { label: string; tone?: 'tint' | 'muted' | 'ok' | 'error'; icon?: IconName }) {
  const { colors } = useTheme();
  const c = { tint: [colors.tint, colors.tintInk], muted: [colors.surfaceMuted, colors.textSoft], ok: [colors.successTint, colors.success], error: [colors.surfaceMuted, colors.error] }[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, backgroundColor: c[0] }}>
      {icon ? <Icon name={icon} size={12} color={c[1]} /> : null}
      <Text v="caption" color={c[1]} style={{ fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

/** Lade-, Leer- und Fehlerzustand: jede Ansicht braucht alle drei (CLAUDE.md). */
export function Loading({ label = 'Wird geladen …' }: { label?: string }) {
  const { colors } = useTheme();
  return (<View accessibilityLiveRegion="polite" style={{ padding: space.xxl, alignItems: 'center', gap: space.md }}><ActivityIndicator color={colors.brand} /><Text color={colors.muted} v="small">{label}</Text></View>);
}
export function Empty({ title, hint }: { title: string; hint?: string }) {
  const { colors } = useTheme();
  return (<Card style={{ alignItems: 'center', gap: 4 }}><Text v="h3" style={{ textAlign: 'center' }}>{title}</Text>{hint ? <Text v="small" color={colors.muted} style={{ textAlign: 'center' }}>{hint}</Text> : null}</Card>);
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <Card style={{ gap: space.md }}>
      <Text v="h3" color={colors.error}>Das hat nicht geklappt</Text>
      <Text v="body" color={colors.textSoft} accessibilityRole="alert">{message}</Text>
      {onRetry ? <Button label="Erneut versuchen" kind="outline" onPress={onRetry} /> : null}
    </Card>
  );
}
export function InlineError({ message }: { message: string | null }) {
  const { colors } = useTheme();
  if (!message) return null;
  return <Text v="small" color={colors.error} accessibilityRole="alert" accessibilityLiveRegion="assertive">{message}</Text>;
}
export function Notice({ text, icon = 'lock' }: { text: string; icon?: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: colors.tint, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: colors.tintBorder }}>
      <Icon name={icon} size={18} color={colors.tintInk} />
      <Text v="small" color={colors.tintStrong} style={{ flex: 1 }}>{text}</Text>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  const title = <Text v="label" color={colors.muted} style={{ fontSize: 13, marginHorizontal: 4, marginBottom: right ? 0 : 8, flexShrink: 1 }} accessibilityRole="header">{children}</Text>;
  if (!right) return title;
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>{title}{right}</View>;
}

export function Field({ label, value, onChangeText, placeholder, multiline, secure, keyboard, autoCapitalize = 'none', error, hint, maxLength, labelColor, returnKeyType, onSubmitEditing, autoCorrect = false }: {
  labelColor?: string; label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; secure?: boolean;
  keyboard?: 'default' | 'email-address' | 'numeric' | 'url'; autoCapitalize?: 'none' | 'sentences' | 'words'; error?: string | null; hint?: string; maxLength?: number;
  returnKeyType?: 'done' | 'next'; onSubmitEditing?: () => void; autoCorrect?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text v="small" color={labelColor ?? colors.muted} style={{ fontWeight: '600' }}>{label}</Text>
      <TextInput accessibilityLabel={tr(label)} aria-label={tr(label)} value={value} onChangeText={onChangeText} placeholder={placeholder ? tr(placeholder) : undefined} placeholderTextColor={colors.muted}
        multiline={multiline} secureTextEntry={secure} keyboardType={keyboard} autoCapitalize={autoCapitalize} autoCorrect={autoCorrect} maxLength={maxLength}
        returnKeyType={returnKeyType} onSubmitEditing={onSubmitEditing ? () => onSubmitEditing() : undefined}
        style={{ minHeight: multiline ? 120 : touch, textAlignVertical: multiline ? 'top' : 'center', paddingHorizontal: space.md, paddingVertical: multiline ? space.md : 0, borderRadius: radius.md, borderWidth: 1, borderColor: error ? colors.error : colors.border, backgroundColor: colors.card, color: colors.text, fontFamily: fonts.regular, fontSize: 15 }} />
      {hint && !error ? <Text v="caption" color={colors.muted}>{hint}</Text> : null}
      <InlineError message={error ?? null} />
    </View>
  );
}

/** Auswahlfeld im ComboBox-Standard (CLAUDE.md): kompaktes Feld, Antippen öffnet die Liste, Auswahl schließt sie. */
export function Select<T extends string>({ label, value, options, onChange, labelColor }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; labelColor?: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const current = tr(options.find((o) => o.value === value)?.label ?? '');
  return (
    <View style={{ gap: 6 }}>
      <Text v="small" color={labelColor ?? colors.muted} style={{ fontWeight: '600' }}>{label}</Text>
      <Pressable accessibilityRole="combobox" accessibilityLabel={`${tr(label)}: ${current}`} accessibilityState={{ expanded: open }} onPress={() => setOpen(true)}
        style={{ minHeight: touch, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text v="bodyLg">{current}</Text>
        <Icon name="chevronDown" size={18} color={colors.muted} />
      </Pressable>
      <OptionSheet visible={open} title={label} options={options} value={value} onSelect={(v) => { onChange(v); setOpen(false); }} onClose={() => setOpen(false)} />
    </View>
  );
}

/** Auswahlliste von unten (wird von `Select` und von der Erinnerungsart je Gebet benutzt). */
export function OptionSheet<T extends string>({ visible, title, options, value, onSelect, onClose }: { visible: boolean; title: string; options: { value: T; label: string }[]; value: T; onSelect: (v: T) => void; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel={tr('Auswahl schließen')} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={onClose}>
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: insets.bottom + space.md, paddingTop: space.sm }}>
          <Text v="h3" style={{ padding: space.lg }} accessibilityRole="header">{title}</Text>
          <ScrollView style={{ maxHeight: 360 }}>
            {options.map((o) => (
              <Pressable key={o.value} accessibilityRole="menuitem" accessibilityLabel={tr(o.label)} accessibilityState={{ selected: o.value === value }} onPress={() => onSelect(o.value)}
                style={{ minHeight: touch, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: o.value === value ? colors.tint : 'transparent' }}>
                <Text v="bodyLg" style={{ fontWeight: o.value === value ? '600' : '400' }}>{tr(o.label)}</Text>
                {o.value === value ? <Icon name="check" size={18} color={colors.brand} /> : null}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

/** Zeile in einer Liste (Profil, Verwaltung). */
/** Zeile in einer Liste (Profil, Verwaltung). `value`: aktueller Wert rechts vor dem Pfeil (z. B. „System“, „Deutsch“). */
export function Row({ label, hint, onPress, right, icon, last, danger, value, badges }: { label: string; hint?: string; onPress?: () => void; right?: React.ReactNode; icon?: IconName; last?: boolean; danger?: boolean; value?: string; badges?: React.ReactNode }) {
  const { colors } = useTheme();
  const inner = (
    <View style={{ minHeight: 60, paddingHorizontal: space.lg, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.divider }}>
      {icon ? <Icon name={icon} size={20} color={danger ? colors.error : colors.textSoft} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text v="bodyLg" color={danger ? colors.error : colors.text} style={{ fontWeight: '600' }}>{label}</Text>
        {badges ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>{badges}</View> : null}
        {hint ? <Text v="small" color={colors.muted}>{hint}</Text> : null}
      </View>
      {value ? <Text v="small" color={colors.muted} style={{ maxWidth: '45%', textAlign: 'right' }}>{value}</Text> : null}
      {right ?? (onPress ? <Icon name="chevron" size={18} color={colors.muted} /> : null)}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={value ? `${tr(label)}: ${value}` : tr(label)} onPress={onPress}>{inner}</Pressable> : inner;
}
export function Group({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const frame = useCardFrame();
  return <View style={[{ backgroundColor: colors.card, borderRadius: radius.xl, overflow: 'hidden' }, frame]}>{children}</View>;
}

/** Bestätigungsdialog (Löschen). Eigener Dialog, weil Alert.alert im Browser nichts anzeigt. */
export function ConfirmDialog({ visible, title, message, confirmLabel, onConfirm, onCancel }: { visible: boolean; title: string; message: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <View accessibilityViewIsModal style={{ backgroundColor: colors.card, borderRadius: radius.xl, padding: space.xl, gap: space.md, width: '100%', maxWidth: 420 }}>
          <Text v="h2" accessibilityRole="header">{title}</Text>
          <Text v="body" color={colors.textSoft}>{message}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, justifyContent: 'flex-end', marginTop: space.sm }}>
            <Button label="Abbrechen" kind="outline" onPress={onCancel} />
            <Button label={confirmLabel} kind="primary" onPress={onConfirm} style={{ backgroundColor: colors.error, borderColor: colors.error }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
