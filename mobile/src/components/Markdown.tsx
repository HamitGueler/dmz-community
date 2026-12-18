import React from 'react';
import { Image, Linking, View } from 'react-native';
import { useSession } from '../auth/session';
import { Block, Inline, parseMarkdown } from '../domain/markdown';
import { radius } from '../theme';
import { useTheme } from '../theme/appearance';
import { Text } from './ui';

function Spans({ inline, size, onLink }: { inline: Inline[]; size?: number; onLink?: () => void }) {
  const { colors } = useTheme();
  return (
    <Text v="body" style={size ? { fontSize: size, lineHeight: size * 1.5 } : undefined}>
      {inline.map((s, i) => s.href ? (
        <Text key={i} v="body" color={colors.brand} accessibilityRole="link" onPress={() => { onLink?.(); Linking.openURL(s.href!).catch(() => undefined); }}
          style={{ textDecorationLine: 'underline', fontWeight: s.bold ? '700' : '400' }}>{s.text}</Text>
      ) : (
        <Text key={i} v="body" style={{ fontWeight: s.bold ? '700' : '400', fontStyle: s.italic ? 'italic' : 'normal' }}>{s.text}</Text>
      ))}
    </Text>
  );
}

/** Zeigt den Langtext eines Beitrags. Bilder stehen als `![Beschreibung](dmzimg:ID)` im Text. `onLink`: beim Öffnen eines Links (Nutzungszähler). */
export function Markdown({ source, onLink }: { source: string | null; onLink?: () => void }) {
  const { colors } = useTheme();
  const { api } = useSession();
  const blocks = parseMarkdown(source);
  const render = (b: Block, i: number) => {
    switch (b.type) {
      case 'h': return <Text key={i} v={b.level === 1 ? 'h1' : 'h2'} accessibilityRole="header" style={{ marginTop: 6 }}>{b.inline.map((s) => s.text).join('')}</Text>;
      case 'li': return (
        <View key={i} style={{ flexDirection: 'row', gap: 8, paddingLeft: 4 }}>
          <Text v="body" color={colors.muted}>{b.marker}</Text>
          <View style={{ flex: 1 }}><Spans inline={b.inline} onLink={onLink} /></View>
        </View>
      );
      case 'quote': return (
        <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: colors.accent, paddingLeft: 12 }}><Spans inline={b.inline} onLink={onLink} /></View>
      );
      case 'image': {
        const uri = api.imageUrl(b.id);
        return uri ? <Image key={i} source={{ uri }} accessibilityLabel={b.alt || 'Bild'} resizeMode="cover" style={{ width: '100%', aspectRatio: 16 / 10, borderRadius: radius.md, backgroundColor: colors.surfaceMuted }} /> : null;
      }
      default: return <Spans key={i} inline={b.inline} onLink={onLink} />;
    }
  };
  return <View style={{ gap: 12 }}>{blocks.map(render)}</View>;
}
