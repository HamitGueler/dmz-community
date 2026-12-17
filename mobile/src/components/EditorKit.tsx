import React, { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tr } from '../i18n/lang';
import { useNav } from '../navigation/navigation';
import { radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon } from './Icon';
import { SubHeader } from './Screen';
import { Card, Chip, ConfirmDialog, InlineError, Text } from './ui';

/**
 * Bausteine für die Formulare der Verwaltung auf dem Handy (README Abschnitt 6):
 * einklappbare Abschnitte, feste Leiste unten mit Vorschau und Speichern, Tastatur schiebt den Inhalt hoch,
 * Rückfrage vor dem Verwerfen ungespeicherter Eingaben.
 */

/** Ist die Bildschirmtastatur offen? Dann blendet das Formular die untere Leiste aus, damit mehr Platz bleibt. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
}

/**
 * Seite eines Formulars: Kopf, scrollbarer Inhalt und feste Leiste unten. `dirty` aktiviert die Rückfrage
 * beim Zurück (Knopf oben und Android-Zurück).
 */
export function EditorScreen({ title, dirty, children, footer, error }: { title: string; dirty: boolean; children: React.ReactNode; footer: React.ReactNode; error?: string | null }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const keyboard = useKeyboardOpen();
  const [ask, setAsk] = useState(false);

  const { setBackGuard } = nav;
  useEffect(() => {
    setBackGuard(dirty ? () => { setAsk(true); return true; } : null);
    return () => setBackGuard(null);
  }, [dirty, setBackGuard]);

  const back = () => (dirty ? setAsk(true) : nav.pop());

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <SubHeader title={title} onBack={back} />
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, gap: space.md }}>{children}</View>
        </ScrollView>
        {/* Fehler bleiben sichtbar, auch wenn die Leiste bei offener Tastatur verschwindet. */}
        {error ? (
          <View style={{ paddingHorizontal: space.lg, paddingVertical: space.sm, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.divider }}>
            <InlineError message={error} />
          </View>
        ) : null}
        {!keyboard ? (
          <View style={{ flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md + insets.bottom, backgroundColor: colors.card, borderTopWidth: error ? 0 : 1, borderTopColor: colors.divider }}>
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
      <ConfirmDialog visible={ask} title="Änderungen verwerfen?" message="Was du eingegeben hast, ist noch nicht gespeichert und geht verloren."
        confirmLabel="Verwerfen" onConfirm={() => { setAsk(false); nav.pop(); }} onCancel={() => setAsk(false)} />
    </View>
  );
}

/** Abschnitt im Formular. Einklappbar mit Kurzfassung im Kopf, damit auf dem Handy nicht alles auf einmal kommt. */
export function FormSection({ title, summary, open, onToggle, children, step }: {
  title: string; summary?: string; open: boolean; onToggle?: () => void; children: React.ReactNode; step?: number;
}) {
  const { colors } = useTheme();
  const head = (
    <View style={{ minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      {step ? (
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
          <Text v="small" color={colors.tintInk} style={{ fontWeight: '700' }}>{String(step)}</Text>
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text v="h3" accessibilityRole="header">{title}</Text>
        {!open && summary ? <Text v="caption" color={colors.muted} numberOfLines={2}>{summary}</Text> : null}
      </View>
      {onToggle ? <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevronDown" size={20} color={colors.muted} /></View> : null}
    </View>
  );
  return (
    <Card style={{ gap: open ? space.md : 0, paddingVertical: space.sm }}>
      {onToggle ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${tr(title)}${!open && summary ? `, ${summary}` : ''}`} accessibilityState={{ expanded: open }} onPress={onToggle}>{head}</Pressable>
      ) : head}
      {open ? <View style={{ gap: space.lg, paddingBottom: space.sm }}>{children}</View> : null}
    </Card>
  );
}

/** Schnellwahl unter einem Eingabefeld (Heute, Morgen …). Füllt nur das Feld; das Feld bleibt frei bearbeitbar. */
export function QuickPicks({ options, value, onPick }: { options: { label: string; value: string }[]; value: string; onPick: (v: string) => void }) {
  if (!options.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.sm, marginTop: -space.sm }}>
      {options.map((o) => <Chip key={`${o.label}${o.value}`} label={o.label} active={o.value === value} onPress={() => onPick(o.value)} />)}
    </ScrollView>
  );
}

/** Vorschau als Vollbild: so erscheint der Eintrag auf der Startseite und auf der Detailseite. */
export function PreviewSheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.page, paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
          <Text v="h2" accessibilityRole="header">Vorschau</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Vorschau schließen')} onPress={onClose} style={{ minWidth: touch, minHeight: touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill }}>
            <Icon name="close" size={22} color={colors.text} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl + insets.bottom }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}
