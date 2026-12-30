import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CREATE_KINDS, CreateKind } from '../domain/rules';
import { tr } from '../i18n/lang';
import { Route } from '../navigation/navigation';
import { radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { Icon, IconName } from './Icon';
import { Text } from './ui';

export const CREATE_ICON: Record<CreateKind, IconName> = { news: 'megaphone', event: 'calendar', family: 'people', condolence: 'info', campaign: 'heart', poll: 'poll', challenge: 'target' };

/** Seite zum Anlegen einer Art: Beiträge über den Beitragseditor mit vorgewählter Art, die anderen über ihren eigenen Editor. */
export const createRoute = (k: CreateKind): Route =>
  k === 'campaign' ? { name: 'campaign' } : k === 'poll' ? { name: 'poll' } : k === 'challenge' ? { name: 'challenge' } : { name: 'post', kind: k };

/** Kachel „Neu anlegen“ (Verwaltung): Symbol und Name, zwei pro Zeile. */
export function CreateTile({ kind, onPress }: { kind: CreateKind; onPress: () => void }) {
  const { colors } = useTheme();
  const k = CREATE_KINDS.find((c) => c.id === kind)!;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr('{0} neu anlegen', tr(k.label))} onPress={onPress}
      style={{ flexBasis: '47%', flexGrow: 1, minHeight: 56, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name={CREATE_ICON[kind]} size={18} color={colors.tintInk} /></View>
      <Text v="bodyLg" style={{ fontWeight: '600', flexShrink: 1 }}>{k.label}</Text>
    </Pressable>
  );
}

/** Auswahl von unten nach „Neu“ auf Start: alle Arten mit kurzer Erklärung. */
export function NewEntrySheet({ visible, onPick, onClose }: { visible: boolean; onPick: (k: CreateKind) => void; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel={tr('Schließen')} style={{ flex: 1 }} onPress={onClose} />
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: insets.bottom + space.md, maxHeight: '85%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingTop: space.sm }}>
            <Text v="h3" accessibilityRole="header" style={{ flex: 1 }}>Was möchtest du anlegen?</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Schließen')} onPress={onClose} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView>
            {CREATE_KINDS.map((k) => (
              <Pressable key={k.id} accessibilityRole="menuitem" accessibilityLabel={`${tr(k.label)}: ${tr(k.hint)}`} onPress={() => onPick(k.id)}
                style={{ minHeight: 60, paddingHorizontal: space.lg, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><Icon name={CREATE_ICON[k.id]} size={20} color={colors.tintInk} /></View>
                <View style={{ flex: 1 }}>
                  <Text v="bodyLg" style={{ fontWeight: '600' }}>{k.label}</Text>
                  <Text v="small" color={colors.muted}>{k.hint}</Text>
                </View>
                <Icon name="chevron" size={18} color={colors.muted} />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
