import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/** Symbole für die Wiedergabe (nur in der Koran-Ansicht). */
export function PlayIcon({ size = 22, color }: { size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M7 4.5v15l12.5-7.5z" fill={color} /></Svg>;
}
export function PauseIcon({ size = 22, color }: { size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Rect x={6} y={4.5} width={4} height={15} rx={1} fill={color} /><Rect x={14} y={4.5} width={4} height={15} rx={1} fill={color} /></Svg>;
}
export function StopIcon({ size = 22, color }: { size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Rect x={6} y={6} width={12} height={12} rx={1.5} fill={color} /></Svg>;
}
