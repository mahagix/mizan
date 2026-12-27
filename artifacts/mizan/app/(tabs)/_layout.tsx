import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Redirect, Tabs } from 'expo-router';
import { useStore } from '@/context/AppStore';
import { NativeTabs } from 'expo-router/native-tabs';
import { SymbolView } from 'expo-symbols';
import type { SFSymbol } from 'expo-symbols';

const TABS: { name: string; title: string; sf: SFSymbol; sfSelected: SFSymbol; feather: keyof typeof Feather.glyphMap }[] = [
  { name: 'index', title: 'I dag', sf: 'sun.max', sfSelected: 'sun.max.fill', feather: 'sun' },
  { name: 'calendar', title: 'Kalender', sf: 'calendar', sfSelected: 'calendar', feather: 'calendar' },
  { name: 'mentor', title: 'Mentor', sf: 'sparkles', sfSelected: 'sparkles', feather: 'compass' },
  { name: 'journal', title: 'Dagbog', sf: 'book', sfSelected: 'book.fill', feather: 'book-open' },
  { name: 'life', title: 'Mit liv', sf: 'leaf', sfSelected: 'leaf.fill', feather: 'feather' },
];

function NativeTabLayout() {
  const c = useColors();
  return (
    <NativeTabs tintColor={c.primary}>
      {TABS.map((t) => (
        <NativeTabs.Trigger key={t.name} name={t.name}>
          <NativeTabs.Trigger.Icon sf={{ default: t.sf, selected: t.sfSelected }} />
          <NativeTabs.Trigger.Label>{t.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const c = useColors();
  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.mutedForeground,
        tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 11 },
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: isIOS ? 'transparent' : c.background,
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: c.border,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView intensity={100} tint="light" style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]} />
          ),
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, focused }) =>
              isIOS ? (
                <SymbolView name={focused ? t.sfSelected : t.sf} tintColor={color} size={23} />
              ) : (
                <Feather name={t.feather} size={21} color={color as string} />
              ),
          }}
        />
      ))}
    </Tabs>
  );
}

export default function TabLayout() {
  const { state } = useStore();
  if (!state.onboarded) return <Redirect href="/onboarding" />;
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
