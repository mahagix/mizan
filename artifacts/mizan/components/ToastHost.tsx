import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { fonts } from '@/components/ui';
import { onToast } from '@/lib/toast';

export function ToastHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);

  useEffect(
    () =>
      onToast((message) => {
        setToast({ id: Date.now(), message });
        AccessibilityInfo.announceForAccessibility(message);
      }),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  if (!toast) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 90 }]}>
      <Animated.View key={toast.id} entering={FadeInDown.duration(200)} exiting={FadeOut.duration(200)} style={[styles.toast, { backgroundColor: c.foreground }]}>
        <Feather name="check-circle" size={16} color={c.background} />
        <Text style={[styles.text, { color: c.background }]}>{toast.message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999 },
  text: { fontFamily: fonts.semibold, fontSize: 14 },
});
