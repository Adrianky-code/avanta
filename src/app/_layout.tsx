import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Colors } from '@/constants/theme';
import { DataProvider } from '@/state/data';
import { ProfileProvider, useProfile } from '@/state/profile';
import { PurchasesProvider } from '@/state/purchases';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: Colors.cream, primary: Colors.forest, card: Colors.cream, text: Colors.text },
};

function RootStack() {
  const { profile, ready } = useProfile();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.cream } }}>
      <Stack.Protected guard={profile.onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="recipe/[id]" />
        <Stack.Screen name="settings" />
      </Stack.Protected>
      <Stack.Protected guard={!profile.onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <ProfileProvider>
        <DataProvider>
          <PurchasesProvider>
            <RootStack />
          </PurchasesProvider>
        </DataProvider>
      </ProfileProvider>
    </ThemeProvider>
  );
}
