import React from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';
import { tr } from '../i18n/lang';

const MARK = require('../../assets/brand/mark-white.png');
/** Kräftigere Linien für das Wasserzeichen im Kopfbereich (Wunsch HG, Dez 2026); erzeugt mit scripts/build-bold-mark.py, Dreieck bleibt von den Linien getrennt. Doppelte Auflösung, gleiches Seitenverhältnis. */
const MARK_BOLD = require('../../assets/brand/mark-white-bold.png');
const FULL = require('../../assets/brand/full-white.png');

/** DMZ-Zeichen, einfarbig weiß (Seitenverhältnis 232:266). Nur auf dunklem Grund verwenden. */
export function LogoMark({ height, opacity = 1, style, bold }: { height: number; opacity?: number; style?: StyleProp<ImageStyle>; bold?: boolean }) {
  return <Image source={bold ? MARK_BOLD : MARK} accessibilityIgnoresInvertColors accessible={false} style={[{ height, width: (height * 232) / 266, opacity }, style]} resizeMode="contain" />;
}

/** DMZ-Zeichen mit Schriftzug „Deutsches Muslimisches Zentrum“ (Seitenverhältnis 233:393). */
export function LogoFull({ height, opacity = 1, style }: { height: number; opacity?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={FULL} accessibilityLabel={tr('Deutsches Muslimisches Zentrum')} style={[{ height, width: (height * 233) / 393, opacity }, style]} resizeMode="contain" />;
}
