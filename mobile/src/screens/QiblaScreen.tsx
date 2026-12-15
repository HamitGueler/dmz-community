import { Magnetometer } from 'expo-sensors';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { Screen, SubHeader } from '../components/Screen';
import { Card, Notice, Text } from '../components/ui';
import { useSettings } from '../data/settings';
import { DECLINATION_BERLIN, placeById, qiblaBearing, turnToQibla } from '../domain/places';
import { useNav } from '../navigation/navigation';
import { useTheme } from '../theme/appearance';

/** Blickrichtung des Handys (0 = Norden, rechtweisend) aus dem Magnetfeld; Handy flach halten. */
function headingFrom(x: number, y: number): number {
  const magnetic = ((Math.atan2(-x, y) * 180) / Math.PI + 360) % 360;
  return (magnetic + DECLINATION_BERLIN + 360) % 360;
}

/** Gebetsrichtung: Kompass mit Pfeil zur Kaaba. Ohne Sensor (Browser, manche Geräte) bleibt die Gradangabe. */
export function QiblaScreen() {
  const { colors } = useTheme();
  const nav = useNav();
  const { settings } = useSettings();
  const place = placeById(settings.placeId);
  const qibla = qiblaBearing(place.lat, place.lon);
  const [heading, setHeading] = useState<number | null>(null);
  const [sensor, setSensor] = useState<'pending' | 'ok' | 'missing'>(Platform.OS === 'web' ? 'missing' : 'pending');
  const smooth = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: { remove: () => void } | null = null;
    let cancelled = false;
    (async () => {
      try {
        if (!(await Magnetometer.isAvailableAsync())) { if (!cancelled) setSensor('missing'); return; }
        Magnetometer.setUpdateInterval(100);
        sub = Magnetometer.addListener(({ x, y }) => {
          // Gleitender Mittelwert über die Feldstärke, damit der Pfeil nicht zittert.
          const s = smooth.current ?? { x, y };
          smooth.current = { x: s.x * 0.8 + x * 0.2, y: s.y * 0.8 + y * 0.2 };
          setHeading(headingFrom(smooth.current.x, smooth.current.y)); setSensor('ok');
        });
      } catch { if (!cancelled) setSensor('missing'); }
    })();
    return () => { cancelled = true; sub?.remove(); };
  }, []);

  const turn = heading === null ? 0 : turnToQibla(qibla, heading);
  const aligned = heading !== null && Math.abs(turn) < 5;
  const S = 260, C = S / 2;
  return (
    <Screen header={<SubHeader title="Gebetsrichtung" onBack={nav.pop} />}>
      <Card style={{ alignItems: 'center', gap: 14 }}>
        <Text v="bodyLg" style={{ textAlign: 'center' }}>Von {place.name} aus liegt Mekka bei <Text v="bodyLg" style={{ fontWeight: '700' }}>{Math.round(qibla)}°</Text> (Südost).</Text>
        {sensor !== 'missing' ? (
          <View accessible accessibilityLabel={heading === null ? 'Kompass wird gestartet' : aligned ? 'Das Handy zeigt zur Gebetsrichtung' : `Drehe das Handy ${turn > 0 ? 'nach rechts' : 'nach links'} um ${Math.round(Math.abs(turn))} Grad`}
            style={{ width: S, height: S }}>
            <Svg width={S} height={S} viewBox={`0 0 ${S} ${S}`}>
              <Circle cx={C} cy={C} r={C - 6} fill="none" stroke={aligned ? colors.success : colors.border} strokeWidth={aligned ? 5 : 3} />
              {[0, 90, 180, 270].map((a) => (<Line key={a} x1={C} y1={10} x2={C} y2={22} stroke={colors.muted} strokeWidth={2} transform={`rotate(${a} ${C} ${C})`} />))}
              <SvgText x={C} y={44} fill={colors.muted} fontSize={14} textAnchor="middle">Handy oben</SvgText>
              {/* Pfeil zur Kaaba, relativ zur Blickrichtung des Handys gedreht */}
              <Path d={`M${C} 54 L${C + 18} ${C} L${C + 6} ${C} L${C + 6} ${C + 70} L${C - 6} ${C + 70} L${C - 6} ${C} L${C - 18} ${C} Z`}
                fill={aligned ? colors.success : colors.brand} transform={`rotate(${turn} ${C} ${C})`} />
              <Circle cx={C} cy={C} r={6} fill={colors.card} stroke={colors.border} strokeWidth={2} />
            </Svg>
          </View>
        ) : null}
        {sensor === 'pending' ? <Text v="body" color={colors.muted}>Kompass wird gestartet …</Text> : null}
        {sensor === 'ok' && aligned ? <Text v="h3" color={colors.success}>Richtung stimmt</Text> : null}
        {sensor === 'ok' && !aligned ? <Text v="body" color={colors.textSoft}>Drehe dich, bis der Pfeil nach oben zeigt.</Text> : null}
      </Card>
      {sensor === 'missing' ? <Notice text={Platform.OS === 'web' ? 'Der Kompass funktioniert in der App auf dem Handy. Die Richtung nach Mekka ist oben in Grad angegeben (0° = Norden, im Uhrzeigersinn).' : 'Dieses Gerät hat keinen Kompass-Sensor. Die Richtung nach Mekka ist oben in Grad angegeben (0° = Norden, im Uhrzeigersinn).'} /> : null}
      <Text v="caption" color={colors.muted} style={{ textAlign: 'center' }}>
        Handy flach halten, von Metall und Magneten fernhalten. Bei Abweichungen den Kompass mit einer Achterbewegung kalibrieren. Der Kompass ist eine Orientierung; die Richtung nach Mekka ist berechnet (Großkreis) und mit etwa 5° Missweisung für Berlin korrigiert.
      </Text>
    </Screen>
  );
}
