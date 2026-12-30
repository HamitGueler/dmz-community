import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteBookmark, moveBookmark, renameBookmark, saveBookmark, useQuranLog } from '../data/quranHistory';
import { surahName } from '../domain/quran';
import { Bookmark, hizbOf, MAX_HISTORY } from '../domain/quranHistory';
import { juzOf, versesOnPage } from '../domain/quranPages';
import { berlinParts, formatTime, monthName } from '../domain/time';
import { tr } from '../i18n/lang';
import { radius, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { useToast } from './feedback';
import { Icon } from './Icon';
import { Button, Empty, Field, SectionTitle, Text } from './ui';

/** Sure, Juz und Hizb des ersten Verses einer Seite. */
function pageInfo(page: number) {
  const v = versesOnPage(page)[0];
  return { surah: surahName(v.surah), juz: juzOf(v.surah, v.ayah), hizb: hizbOf(v.surah, v.ayah) };
}
/** „16. Dezember, 03:15“ in Berliner Zeit. */
const when = (iso: string) => { const p = berlinParts(iso); return `${p.day}. ${monthName(p.month0)}, ${formatTime(iso)}`; };
/** Der Standardname „Seite 12“ wird in der aktuellen Sprache angezeigt. */
const shownName = (name: string) => { const m = /^Seite (\d+)$/.exec(name); return m ? tr('Seite {0}', m[1]) : name; };
const detail = (page: number, iso: string) => { const i = pageInfo(page); return `${tr('Juz {0}, Hizb {1}', i.juz, i.hizb)} · ${when(iso)}`; };

function PageRow({ page, at, name, onPress, onMore }: { page: number; at: string; name?: string; onPress: () => void; onMore?: () => void }) {
  const { colors } = useTheme();
  const info = pageInfo(page);
  const sub = `${detail(page, at)}${name ? ` (${shownName(name)})` : ''}`;
  return (
    <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('{0}, Seite {1}, {2} öffnen', name ? shownName(name) : info.surah, page, info.surah)}
        accessibilityHint={onMore ? tr('Lange drücken zum Umbenennen oder Löschen') : undefined}
        onPress={onPress} onLongPress={onMore}
        style={({ pressed }) => ({ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: 14, paddingRight: onMore ? 0 : 14, paddingVertical: space.sm, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '600' }}>{info.surah}</Text>
          <Text v="caption" color={colors.muted}>{sub}</Text>
        </View>
        <Text v="h3" color={colors.brand}>{page}</Text>
      </Pressable>
      {onMore ? (
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Lesezeichen „{0}“ bearbeiten', shownName(name ?? ''))} onPress={onMore}
          style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="edit" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Blatt von unten im Stil von VerseSheet. */
function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel={tr('Schließen')} style={{ flex: 1 }} onPress={onClose} />
        <View accessibilityViewIsModal style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, paddingBottom: insets.bottom + space.md, maxHeight: '85%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm }}>
            <Text v="h3" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Schließen')} onPress={onClose} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.md }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Umbenennen oder Löschen eines Lesezeichens; Löschen mit Rückfrage im Blatt selbst. */
function EditBookmarkSheet({ bookmark, onClose }: { bookmark: Bookmark | null; onClose: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setName(bookmark ? shownName(bookmark.name) : ''); setConfirm(false); }, [bookmark]);
  const close = () => { setConfirm(false); onClose(); };
  return (
    <Sheet visible={!!bookmark} title={tr('Lesezeichen bearbeiten')} onClose={close}>
      {bookmark ? (
        <>
          <Text v="small" color={colors.muted}>{`${tr('Seite {0}', bookmark.page)} · ${pageInfo(bookmark.page).surah} · ${detail(bookmark.page, bookmark.at)}`}</Text>
          <Field label="Name" value={name} onChangeText={setName} maxLength={60} autoCapitalize="sentences" />
          <Button label="Speichern" onPress={() => { renameBookmark(bookmark.id, name); toast.notify(tr('Lesezeichen umbenannt.')); close(); }} />
          {confirm ? (
            <View style={{ gap: space.sm }}>
              <Text v="small" color={colors.error}>{tr('Lesezeichen „{0}“ wirklich löschen?', shownName(bookmark.name))}</Text>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button label="Abbrechen" kind="outline" style={{ flex: 1 }} onPress={() => setConfirm(false)} />
                <Button label="Löschen" kind="danger" icon="trash" style={{ flex: 1 }} onPress={() => { deleteBookmark(bookmark.id); toast.notify(tr('Lesezeichen gelöscht.')); close(); }} />
              </View>
            </View>
          ) : (
            <Button label="Lesezeichen löschen" kind="danger" icon="trash" onPress={() => setConfirm(true)} />
          )}
        </>
      ) : null}
    </Sheet>
  );
}

/** Verlauf („Zuletzt gelesen“) und Lesezeichen, wie in verbreiteten Koran-Apps. */
export function QuranHistory({ onOpen }: { onOpen: (page: number) => void }) {
  const log = useQuranLog();
  const [editing, setEditing] = useState<Bookmark | null>(null);
  return (
    <View style={{ gap: space.lg }}>
      {/* Lesezeichen zuerst: bewusst gesetzt und dauerhaft; „Zuletzt gelesen“ ändert sich ständig und steht ohnehin als „Weiterlesen“ oben. */}
      <View style={{ gap: space.sm }}>
        <SectionTitle>Lesezeichen</SectionTitle>
        {log.bookmarks.length === 0 ? <Empty title="Noch keine Lesezeichen." hint="Im Koran unten links auf das Lesezeichen tippen." />
          : log.bookmarks.map((b) => <PageRow key={b.id} page={b.page} at={b.at} name={b.name} onPress={() => onOpen(b.page)} onMore={() => setEditing(b)} />)}
      </View>
      <View style={{ gap: space.sm }}>
        <SectionTitle>Zuletzt gelesen</SectionTitle>
        {log.history.length === 0 ? <Empty title="Noch nichts gelesen." hint="Die letzten fünf geöffneten Seiten erscheinen hier." />
          : log.history.slice(0, MAX_HISTORY).map((h) => <PageRow key={h.page} page={h.page} at={h.at} onPress={() => onOpen(h.page)} />)}
      </View>
      <EditBookmarkSheet bookmark={editing} onClose={() => setEditing(null)} />
    </View>
  );
}

/** „Lesezeichen setzen“ im Koran: neues Lesezeichen oder ein vorhandenes auf diese Seite verschieben. */
export function BookmarkSheet({ visible, page, onClose }: { visible: boolean; page: number; onClose: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const log = useQuranLog();
  const info = pageInfo(page);
  const [name, setName] = useState(info.surah);
  useEffect(() => { if (visible) setName(pageInfo(page).surah); }, [visible, page]);
  return (
    <Sheet visible={visible} title={tr('Lesezeichen setzen')} onClose={onClose}>
      <Text v="small" color={colors.muted}>{`${tr('Seite {0}', page)} · ${info.surah} · ${tr('Juz {0}, Hizb {1}', info.juz, info.hizb)}`}</Text>
      <Field label="Name" value={name} onChangeText={setName} maxLength={60} autoCapitalize="sentences" hint="Leer lassen für „Seite …“." />
      <Button label="Speichern" icon="bookmark" onPress={() => { saveBookmark(name, page); toast.notify(tr('Lesezeichen gespeichert.')); onClose(); }} />
      {log.bookmarks.length ? (
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          <SectionTitle>Vorhandenes Lesezeichen verschieben</SectionTitle>
          {log.bookmarks.map((b) => (
            <View key={b.id} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingLeft: 14, paddingRight: space.xs, paddingVertical: space.xs }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{shownName(b.name)}</Text>
                <Text v="caption" color={colors.muted}>{`${tr('Seite {0}', b.page)} · ${pageInfo(b.page).surah}`}</Text>
              </View>
              {b.page === page ? <Text v="caption" color={colors.muted} style={{ paddingHorizontal: space.md }}>Hier</Text> : (
                <Button label="Hierher verschieben" kind="text" style={{ paddingHorizontal: space.md }} accessibilityLabel={tr('Lesezeichen „{0}“ auf Seite {1} verschieben', shownName(b.name), page)}
                  onPress={() => { moveBookmark(b.id, page); toast.notify(tr('Lesezeichen „{0}“ verschoben.', shownName(b.name))); onClose(); }} />
              )}
            </View>
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}
