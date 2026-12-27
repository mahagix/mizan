import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Lora_500Medium, Lora_600SemiBold } from '@expo-google-fonts/lora';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { AppStoreProvider } from '@/context/AppStore';
import { AppGate } from '@/components/AppGate';
import { ScreenCover } from '@/components/LockScreen';
import { useColors } from '@/hooks/useColors';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  const c = useColors();
  const header = {
    headerStyle: { backgroundColor: c.background },
    headerShadowVisible: false,
    headerTintColor: c.primary,
    headerTitleStyle: { fontFamily: 'Inter_600SemiBold', color: c.foreground },
    headerBackTitle: 'Tilbage',
    contentStyle: { backgroundColor: c.background },
  };
  const modal = { ...header, presentation: 'modal' as const };
  return (
    <AppGate>
      <Stack screenOptions={header} screenLayout={({ children }) => <ScreenCover>{children}</ScreenCover>}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="event/[id]" options={{ ...modal, title: 'Begivenhed' }} />
        <Stack.Screen name="habit/[id]" options={{ ...modal, title: 'Vane' }} />
        <Stack.Screen name="journal/[id]" options={{ ...modal, title: 'Dagbog' }} />
        <Stack.Screen name="reminder/[id]" options={{ ...modal, title: 'Påmindelse' }} />
        <Stack.Screen name="member/[id]" options={{ ...modal, title: 'Familiemedlem' }} />
        <Stack.Screen name="habits" options={{ title: 'Vaner og rutiner' }} />
        <Stack.Screen name="family" options={{ title: 'Familie' }} />
        <Stack.Screen name="life-plan" options={{ title: 'Livsplan' }} />
        <Stack.Screen name="profile" options={{ title: 'Profil' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifikationer' }} />
        <Stack.Screen name="settings" options={{ title: 'Indstillinger' }} />
        <Stack.Screen name="tasks" options={{ title: 'Opgaver' }} />
        <Stack.Screen name="module/[key]" options={{ title: '' }} />
      </Stack>
    </AppGate>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Lora_500Medium,
    Lora_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <AppStoreProvider>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <KeyboardProvider>
                <StatusBar style="dark" />
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </AppStoreProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
