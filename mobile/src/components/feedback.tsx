import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/appearance';
import { Text } from './ui';

type Ctx = { notify: (message: string) => void };
const ToastContext = createContext<Ctx>({ notify: () => undefined });
export const useToast = () => useContext(ToastContext);

/** Kurze Rückmeldung unten, verschwindet nach vier Sekunden; Screenreader lesen sie vor. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 4000);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      {msg ? (
        <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 90, alignItems: 'center' }}>
          <View style={{ backgroundColor: colors.header, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, maxWidth: 480 }}>
            <Text v="small" color="#FFFFFF" style={{ textAlign: 'center' }}>{msg}</Text>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
