import { setAudioModeAsync } from 'expo-audio';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { loadLibrary } from '@/lib/library';
import { loadSettings, useSettings } from '@/lib/settings';
import { C } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, primary: C.amber, text: C.text, border: C.line },
};

export default function RootLayout() {
  const { loaded } = useSettings();

  useEffect(() => {
    Promise.all([loadSettings(), loadLibrary()]).finally(() => SplashScreen.hideAsync());
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        {loaded ? (
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="story/[id]" options={{ animation: 'slide_from_bottom', gestureEnabled: true }} />
          </Stack>
        ) : null}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
