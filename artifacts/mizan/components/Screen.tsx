import React, { ReactNode } from 'react';
import { Platform, RefreshControlProps, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { fonts } from '@/components/ui';

/** Top-level tab screen with a custom large header (no navigation bar). */
export function TabScreen({
  eyebrow,
  title,
  right,
  children,
  refreshControl,
}: {
  eyebrow?: string;
  title: string;
  right?: ReactNode;
  children: ReactNode;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const top = Platform.OS === 'web' ? 67 : insets.top;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ paddingTop: top + 12, paddingBottom: 130, paddingHorizontal: 20, gap: 14 }}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          {eyebrow ? <Text style={[styles.eyebrow, { color: c.mutedForeground }]}>{eyebrow}</Text> : null}
          <Text style={[styles.title, { color: c.foreground }]}>{title}</Text>
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {children}
    </ScrollView>
  );
}

/** Pushed / modal stack screen content with keyboard-aware scrolling. */
export function FormScreen({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <KeyboardAwareScrollViewCompat
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ padding: 20, paddingBottom: Platform.OS === 'web' ? 60 : 48, gap: 16 }}
      bottomOffset={24}
    >
      {children}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 6 },
  eyebrow: { fontFamily: fonts.medium, fontSize: 14, marginBottom: 2 },
  title: { fontFamily: fonts.serif, fontSize: 32, letterSpacing: -0.5 },
  right: { flexDirection: 'row', gap: 8, paddingBottom: 4 },
});
