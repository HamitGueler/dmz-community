import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName = 'home' | 'prayer' | 'calendar' | 'heart' | 'user' | 'bell' | 'clock' | 'pin' | 'plus' | 'chevron' | 'back' | 'check' | 'lock' | 'close' | 'edit' | 'trash' | 'copy' | 'people' | 'chevronDown' | 'rings' | 'book' | 'bellOff' | 'vibrate' | 'bookmark' | 'bookmarkFilled' | 'globe' | 'jump' | 'wrap' | 'pages' | 'bellRing' | 'poll' | 'target' | 'moon' | 'megaphone' | 'share' | 'info' | 'sun' | 'bank' | 'gear' | 'chart';

/** Linien-Symbole im Stil der Design-Vorschau (24er Raster, runde Enden). Nur dekorativ; Beschriftung am Knopf. */
export function Icon({ name, size = 22, color, stroke = 1.8, fill = 'none' }: { name: IconName; size?: number; color: string; stroke?: number; fill?: string }) {
  const p = { stroke: color, strokeWidth: stroke, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'home' && (<><Path d="M4 11l8-6 8 6v9H4z" {...p} /><Path d="M10 20v-5h4v5" {...p} /></>)}
      {name === 'prayer' && (<><Path d="M5 20V11a7 7 0 0 1 14 0v9z" {...p} /><Path d="M12 4V2M9 20v-4a3 3 0 0 1 6 0v4" {...p} /></>)}
      {name === 'calendar' && (<><Rect x="3" y="5" width="18" height="16" rx="2" {...p} /><Path d="M3 10h18M8 3v4M16 3v4" {...p} /></>)}
      {name === 'heart' && <Path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" {...p} fill={fill} />}
      {name === 'user' && (<><Circle cx="12" cy="8" r="4" {...p} /><Path d="M4 21a8 8 0 0 1 16 0" {...p} /></>)}
      {name === 'bell' && (<><Path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" {...p} fill={fill} /><Path d="M10.3 20a2 2 0 0 0 3.4 0" {...p} /></>)}
      {name === 'bellRing' && (<><Path d="M7 9a5 5 0 0 1 10 0c0 6 2.5 7 2.5 7h-15S7 15 7 9" {...p} fill={fill} /><Path d="M10.5 20a1.8 1.8 0 0 0 3 0M3 5.5a9 9 0 0 1 2.5-3M21 5.5a9 9 0 0 0-2.5-3" {...p} /></>)}
      {name === 'vibrate' && (<><Rect x="8" y="3" width="8" height="18" rx="2" {...p} /><Path d="M4 8v8M20 8v8M2 10.5v3M22 10.5v3" {...p} /></>)}
      {name === 'bellOff' && (<><Path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" {...p} /><Path d="M10.3 20a2 2 0 0 0 3.4 0M4 4l16 16" {...p} /></>)}
      {name === 'clock' && (<><Circle cx="12" cy="12" r="9" {...p} /><Path d="M12 7v5l3 2" {...p} /></>)}
      {name === 'pin' && (<><Path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z" {...p} /><Circle cx="12" cy="10" r="2.5" {...p} /></>)}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} strokeWidth={2.2} />}
      {name === 'chevron' && <Path d="M9 6l6 6-6 6" {...p} />}
      {name === 'chevronDown' && <Path d="M6 9l6 6 6-6" {...p} />}
      {name === 'back' && <Path d="M15 6l-6 6 6 6" {...p} />}
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} strokeWidth={2.2} />}
      {name === 'lock' && (<><Rect x="5" y="11" width="14" height="9" rx="2" {...p} /><Path d="M8 11V8a4 4 0 0 1 8 0v3" {...p} /></>)}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...p} />}
      {name === 'edit' && <Path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" {...p} />}
      {name === 'trash' && <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" {...p} />}
      {name === 'copy' && (<><Rect x="8" y="8" width="12" height="12" rx="2" {...p} /><Path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" {...p} /></>)}
      {name === 'people' && (<><Circle cx="9" cy="8" r="3" {...p} /><Path d="M3 20a6 6 0 0 1 12 0M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6" {...p} /></>)}
      {name === 'rings' && (<><Circle cx="9" cy="14" r="5" {...p} /><Circle cx="15" cy="14" r="5" {...p} /><Path d="M10 4l2 3 2-3" {...p} /></>)}
      {name === 'book' && (<><Path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5z" {...p} /><Path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z" {...p} /></>)}
      {name === 'bookmark' && <Path d="M6 3h12v18l-6-4.5L6 21z" {...p} />}
      {name === 'bookmarkFilled' && <Path d="M6 3h12v18l-6-4.5L6 21z" {...p} fill={color} />}
      {name === 'globe' && (<><Circle cx="12" cy="12" r="9" {...p} /><Path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" {...p} /></>)}
      {name === 'jump' && (<><Path d="M3 12h9M9 8.5l3.5 3.5L9 15.5" {...p} /><Path d="M15 6h6M15 12h6M15 18h6" {...p} /></>)}
      {name === 'wrap' && (<><Path d="M3 6h18M3 12h14a3 3 0 0 1 0 6h-5" {...p} /><Path d="M14 15.5L11.5 18l2.5 2.5M3 18h5" {...p} /></>)}
      {name === 'chart' && (<Path d="M4 4v16h16M8 16v-5M12 16V8M16 16v-3" {...p} />)}
      {name === 'poll' && (<><Rect x="3" y="4" width="18" height="16" rx="2" {...p} /><Path d="M7 9h6M7 12.5h10M7 16h4" {...p} strokeWidth={2.4} /></>)}
      {name === 'target' && (<><Circle cx="12" cy="12" r="9" {...p} /><Circle cx="12" cy="12" r="5" {...p} /><Circle cx="12" cy="12" r="1.5" {...p} fill={color} /></>)}
      {name === 'moon' && <Path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" {...p} />}
      {name === 'megaphone' && (<><Path d="M3 10v4h3l6 4V6L6 10z" {...p} /><Path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" {...p} /></>)}
      {name === 'share' && (<><Path d="M12 3v12M8 7l4-4 4 4" {...p} /><Path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" {...p} /></>)}
      {name === 'info' && (<><Circle cx="12" cy="12" r="9" {...p} /><Path d="M12 11v6M12 7.5v.5" {...p} strokeWidth={2.2} /></>)}
      {name === 'sun' && (<><Circle cx="12" cy="12" r="4" {...p} /><Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" {...p} /></>)}
      {name === 'bank' && (<><Rect x="3" y="6" width="18" height="13" rx="2" {...p} /><Path d="M3 10h18M7 15h4" {...p} /></>)}
      {name === 'gear' && (<><Circle cx="12" cy="12" r="3" {...p} /><Path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" {...p} /></>)}
      {name === 'pages' && (<><Rect x="4" y="3" width="16" height="18" rx="1.5" {...p} /><Path d="M8 7h8M8 10.5h8M8 14h8M8 17.5h5" {...p} /></>)}
    </Svg>
  );
}

/** Geometrisches Muster im Kopfbereich (wie in der Vorschau). */
export function HeaderPattern({ size = 220, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke={color} strokeWidth={1.2} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect x="20" y="20" width="60" height="60" />
      <Rect x="20" y="20" width="60" height="60" transform="rotate(45 50 50)" />
      <Circle cx="50" cy="50" r="14" />
      <Circle cx="50" cy="50" r="42" />
    </Svg>
  );
}
