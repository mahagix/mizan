import React, { createContext, ReactNode, useContext } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Body, Button, fonts } from '@/components/ui';

/** The cover currently required, or null when content may be shown. */
export const CoverContext = createContext<ReactNode>(null);

/** Hides a screen. Without `onUnlock` it is only the privacy cover. */
export function LockScreen({ error, onUnlock }: { error?: string | null; onUnlock?: () => void }) {
  const c = useColors();
  return (
    <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: c.background }]} accessibilityViewIsModal>
      <Image source={require('@/assets/images/icon.png')} style={styles.icon} />
      <Text style={[styles.brand, { color: c.foreground }]}>MIZAN</Text>
      <Text style={[styles.tagline, { color: c.mutedForeground }]}>Tro · Disciplin · Balance</Text>
      {error ? <Body muted size={14} style={{ textAlign: 'center' }}>{error}</Body> : null}
      {onUnlock ? <Button title="Lås op" icon="unlock" onPress={onUnlock} testID="unlock" style={{ minWidth: 180 }} /> : null}
    </View>
  );
}

/**
 * Wraps every screen. Native pop-up screens can be presented above the app-wide
 * overlay, so each one also carries its own cover. The screen stays mounted, so
 * unsaved text is kept.
 */
export function ScreenCover({ children }: { children: ReactNode }) {
  const cover = useContext(CoverContext);
  return (
    <View style={{ flex: 1 }}>
      {children}
      {cover}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 },
  icon: { width: 84, height: 84, borderRadius: 20, marginBottom: 6 },
  brand: { fontFamily: fonts.serifBold, fontSize: 30, letterSpacing: 6 },
  tagline: { fontFamily: fonts.medium, fontSize: 14, letterSpacing: 1, marginBottom: 12 },
});
