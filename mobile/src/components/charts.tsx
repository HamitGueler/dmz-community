import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { scaleBand, scaleLinear } from 'd3-scale';
import { arc, curveMonotoneX, line, pie } from 'd3-shape';
import { formatCount } from '../domain/challenges';
import type { MonthPoint } from '../domain/usage';
import { percentText } from '../domain/usage';
import { isRtl, tr, useLang } from '../i18n';
import { chartSeries, fontForWeight, space, touch } from '../theme';
import { useTheme } from '../theme/appearance';
import { Text, uiFonts } from './ui';

/**
 * Diagramme mit D3 wie in der Finanzen-App (README, Abschnitt 20): `d3-scale` und `d3-shape` rechnen Achsen,
 * Bögen und Linien, `react-native-svg` zeichnet. Läuft so auf Android, iOS und im Browser.
 * Grundsätze: Zahlen stehen immer auch als Text daneben (Aussage hängt nie an der Farbe allein), Achsenschrift wächst
 * mit der Systemschrift mit, Arabisch spiegelt die Zeitachse (neuester Monat links), Farben nur aus dem Theme.
 */

/** Faktor der Systemschrift, für SVG-Text (der wächst nicht von selbst mit). Begrenzt, damit die Achse lesbar bleibt. */
function useChartFont() {
  const { fontScale } = useWindowDimensions();
  const k = Math.min(Math.max(fontScale || 1, 1), 1.6);
  return { k, axis: Math.round(11 * k), family: fontForWeight('400', uiFonts()) };
}

/** SVG rechnet immer von links; die Spiegelung für Arabisch macht die Skala selbst, nicht die Schreibrichtung. */
const LTR = { direction: 'ltr' } as const;

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(0);
  return [width, (e) => setWidth(Math.round(e.nativeEvent.layout.width))];
}

/** Rechteck mit abgerundeten oberen Ecken (Datenende), unten gerade auf der Grundlinie. */
function topRoundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

// ------------------------------------------------------------------ Säulen je Monat

/**
 * Säulen je Monat für eine Kennzahl, ältester Monat am Anfang der Leserichtung. Der laufende Monat (der letzte) ist
 * heller, weil er noch nicht vorbei ist. Gestrichelte Linie: Durchschnitt der abgeschlossenen Monate.
 * Antippen einer Säule zeigt Monat und Wert über dem Diagramm; nochmal antippen hebt die Auswahl auf.
 */
export function MonthColumns({ points, average, title }: { points: MonthPoint[]; average: number; title: string }) {
  const { colors } = useTheme();
  const lang = useLang();
  const rtl = isRtl(lang);
  const font = useChartFont();
  const [width, onLayout] = useWidth();
  const [selected, setSelected] = useState<string | null>(null);

  const height = Math.round(150 + 30 * font.k);
  const axisW = Math.round(30 * font.k);
  const margin = { top: 10, bottom: Math.round(font.axis + 12), start: axisW, end: 6 };
  const innerW = Math.max(0, width - margin.start - margin.end);
  const innerH = height - margin.top - margin.bottom;
  const ox = rtl ? margin.end : margin.start; // linke Kante der Zeichenfläche

  const { x, y, ticks } = useMemo(() => {
    const max = Math.max(1, average, ...points.map((p) => p.value));
    const yScale = scaleLinear().domain([0, max]).nice(3).range([innerH, 0]);
    const keys = points.map((p) => p.month);
    const xScale = scaleBand<string>().domain(rtl ? [...keys].reverse() : keys).range([0, innerW]).paddingInner(points.length > 12 ? 0.25 : 0.35).paddingOuter(0.15);
    return { x: xScale, y: yScale, ticks: yScale.ticks(3).filter((t) => Number.isInteger(t)) };
  }, [points, average, innerW, innerH, rtl]);

  const barW = Math.min(x.bandwidth(), 34);
  const offset = (x.bandwidth() - barW) / 2;
  // Bei vielen Monaten nur jede n-te Beschriftung, der letzte Monat immer.
  const every = Math.max(1, Math.ceil(points.length / Math.max(3, Math.floor(innerW / (font.axis * 3.6)))));
  const showLabel = (i: number) => (points.length - 1 - i) % every === 0;
  const last = points.length - 1;
  const sel = points.find((p) => p.month === selected) ?? null;
  const selIndex = sel ? points.indexOf(sel) : -1;

  return (
    <View style={{ gap: space.sm }}>
      <Text v="small" color={colors.muted} accessibilityLiveRegion="polite">
        {sel
          ? `${sel.label}${selIndex === last ? ` (${tr('laufend')})` : ''}: ${formatCount(sel.value)}`
          : tr('Ø {0} pro Monat · Säule antippen', formatCount(Math.round(average)))}
      </Text>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 ? (
          <Svg width={width} height={height} style={LTR}>
            <G x={ox} y={margin.top}>
              {ticks.map((t) => (
                <G key={t}>
                  <Line x1={0} x2={innerW} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={t === 0 ? 1 : 0.75} strokeDasharray={t === 0 ? undefined : '3 4'} />
                  <SvgText x={rtl ? innerW + 6 : -6} y={y(t) + font.axis / 3} fontSize={font.axis} fontFamily={font.family} fill={colors.muted} textAnchor={rtl ? 'start' : 'end'}>
                    {formatCount(t)}
                  </SvgText>
                </G>
              ))}
              {points.map((p, i) => {
                const h = innerH - y(p.value);
                const bx = (x(p.month) ?? 0) + offset;
                const dim = selected !== null && selected !== p.month;
                const running = i === last && points.length > 1;
                return h > 0 ? (
                  <Path key={p.month} d={topRoundedRect(bx, y(p.value), barW, Math.max(1, h), 4)} fill={colors.progress} opacity={dim ? 0.3 : running ? 0.5 : 1} />
                ) : null;
              })}
              {average > 0 ? (
                <Line x1={0} x2={innerW} y1={y(average)} y2={y(average)} stroke={colors.text} strokeWidth={1.5} strokeDasharray="5 4" opacity={0.7} />
              ) : null}
              {points.map((p, i) => (showLabel(i) || p.month === selected ? (
                <SvgText key={p.month} x={(x(p.month) ?? 0) + x.bandwidth() / 2} y={innerH + font.axis + 6} fontSize={font.axis} fontFamily={font.family}
                  fontWeight={p.month === selected ? '700' : '400'} fill={p.month === selected ? colors.text : colors.muted} textAnchor="middle">
                  {p.short}
                </SvgText>
              ) : null))}
            </G>
          </Svg>
        ) : null}
        {/* Trefferflächen über die volle Höhe, breiter als die Säule; Reihenfolge wie im Bild (feste Richtung). */}
        {width > 0 ? (
          <View style={{ position: 'absolute', top: 0, height, left: ox, width: innerW, flexDirection: 'row', direction: 'ltr' }}>
            {(rtl ? [...points].reverse() : points).map((p) => (
              <Pressable key={p.month} onPress={() => setSelected((c) => (c === p.month ? null : p.month))} style={{ flex: 1 }}
                accessibilityRole="button" accessibilityState={{ selected: selected === p.month }}
                accessibilityLabel={`${title}, ${p.label}: ${formatCount(p.value)}`} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: 4 }}>
        <LegendKey kind="line" color={colors.text} label={tr('Durchschnitt (abgeschlossene Monate)')} />
        {points.length > 1 ? <LegendKey kind="box" color={colors.progress} faded label={tr('laufender Monat, noch nicht vorbei')} /> : null}
      </View>
    </View>
  );
}

function LegendKey({ kind, color, label, faded }: { kind: 'line' | 'box'; color: string; label: string; faded?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {kind === 'line'
        ? <Svg width={18} height={4}><Line x1={0} x2={18} y1={2} y2={2} stroke={color} strokeWidth={1.5} strokeDasharray="5 3" /></Svg>
        : <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color, opacity: faded ? 0.5 : 1 }} />}
      <Text v="caption" color={colors.muted}>{label}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ Ring (Anteile)

export type Slice = { key: string; label: string; value: number; share: number };

/**
 * Ringdiagramm für Anteile (höchstens vier Bereiche, Farbe fest je Bereich). In der Mitte die Summe bzw. der
 * angetippte Bereich; darunter die Legende mit Zahl und Prozent als Text, jede Zeile antippbar (48 dp).
 */
export function Donut({ slices, centerLabel }: { slices: Slice[]; centerLabel: string }) {
  const { colors, mode } = useTheme();
  const font = useChartFont();
  const [selected, setSelected] = useState<string | null>(null);
  const palette = chartSeries[mode];
  const size = Math.round(168 + 24 * (font.k - 1));
  const outer = size / 2;
  const inner = outer * 0.62;
  const total = slices.reduce((s, x) => s + x.value, 0);

  const arcs = useMemo(() => {
    const layout = pie<Slice>().value((d) => d.value).sort(null).padAngle(slices.filter((s) => s.value > 0).length > 1 ? 0.025 : 0);
    const shape = arc<ReturnType<typeof layout>[number]>().innerRadius(inner).outerRadius(outer).cornerRadius(3);
    return layout(slices).map((a, i) => ({ key: a.data.key, d: shape(a) ?? '', color: palette[i % palette.length], value: a.value }));
  }, [slices, inner, outer, palette]);

  const sel = slices.find((s) => s.key === selected) ?? null;
  return (
    <View style={{ gap: space.md }}>
      <View style={{ alignSelf: 'center', width: size, height: size }}>
        <Svg width={size} height={size} style={LTR}>
          <G x={outer} y={outer}>
            {arcs.map((a) => (a.value > 0 ? (
              <Path key={a.key} d={a.d} fill={a.color} opacity={selected && selected !== a.key ? 0.3 : 1}
                onPress={() => setSelected((c) => (c === a.key ? null : a.key))} />
            ) : null))}
          </G>
        </Svg>
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: inner * 0.35 }}>
          <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
            {sel ? percentText(sel.share) : formatCount(total)}
          </Text>
          <Text v="caption" color={colors.muted} numberOfLines={2} style={{ textAlign: 'center' }}>{sel ? tr(sel.label) : tr(centerLabel)}</Text>
        </View>
      </View>
      <View>
        {slices.map((s, i) => (
          <Pressable key={s.key} onPress={() => setSelected((c) => (c === s.key ? null : s.key))}
            accessibilityRole="button" accessibilityState={{ selected: selected === s.key }}
            accessibilityLabel={`${tr(s.label)}: ${formatCount(s.value)}, ${percentText(s.share)}`}
            style={{ minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.divider, opacity: selected && selected !== s.key ? 0.6 : 1 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: palette[i % palette.length] }} />
            <Text v="body" style={{ flex: 1, fontWeight: selected === s.key ? '600' : '400' }}>{s.label}</Text>
            <Text v="body" style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatCount(s.value)}</Text>
            <Text v="small" color={colors.muted} style={{ minWidth: 44 * font.k, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{percentText(s.share)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ Mini-Verlauf

/**
 * Kleiner Verlauf ohne Achsen (Sparkline) neben einer Zahl: nur die Form (Tiefst- bis Höchstwert), Punkt am letzten
 * Wert. Gedacht für abgeschlossene Monate, damit der laufende Monat nicht wie ein Einbruch aussieht.
 * Nur Ergänzung zur Zahl daneben, deshalb für Screenreader ausgeblendet. Bei weniger als zwei Werten nichts.
 */
export function Sparkline({ values, width = 64, height = 22 }: { values: number[]; width?: number; height?: number }) {
  const { colors } = useTheme();
  const lang = useLang();
  if (values.length < 2) return null;
  const pad = 4;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const xs = scaleLinear().domain([0, values.length - 1]).range(isRtl(lang) ? [width - pad, pad] : [pad, width - pad]);
  // Ohne Schwankung eine gerade Linie in der Mitte statt einer Division durch null.
  const ys = hi > lo ? scaleLinear().domain([lo, hi]).range([height - pad, pad]) : () => height / 2;
  const d = line<number>().x((_, i) => xs(i)).y((v) => ys(v)).curve(curveMonotoneX)(values) ?? '';
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width, height }}>
      <Svg width={width} height={height} style={LTR}>
        <Path d={d} stroke={colors.muted} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={xs(values.length - 1)} cy={ys(values[values.length - 1])} r={3} fill={colors.progress} />
      </Svg>
    </View>
  );
}
