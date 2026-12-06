import { DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect, type ReactNode } from 'react';

import { Body, Button, Card, Heading, Screen } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { DataProvider } from '@/state/data';
import { ProfileProvider, useProfile } from '@/state/profile';
import { PurchasesProvider } from '@/state/purchases';
import { deviceLang, setLang, t } from '@/i18n';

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

/** Remounts the app when the language changes, so every screen and cached text is redrawn in it. */
function LanguageGate({ children }: { children: ReactNode }) {
  const { profile } = useProfile();
  const lang = profile.lang ?? deviceLang();
  setLang(lang);
  return <Fragment key={lang}>{children}</Fragment>;
}

/**
 * A screen that crashed shows this instead of a blank app. Saved data isn't touched: "Try again"
 * redraws the app from it. The error goes to the device log only; nothing is sent anywhere.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    console.error('Avanta screen error', error);
    SplashScreen.hideAsync().catch(() => {});
  }, [error]);
  return (
    <Screen tabs={false}>
      <Card tone="danger">
        <Heading>{t('Something went wrong')}</Heading>
        <Body>{t('Your profile, list and spending are saved. Try again; if it keeps happening, restart the app.')}</Body>
      </Card>
      <Button label={t('Try again')} onPress={retry} />
    </Screen>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <ProfileProvider>
        <LanguageGate>
          <DataProvider>
            <PurchasesProvider>
              <RootStack />
            </PurchasesProvider>
          </DataProvider>
        </LanguageGate>
      </ProfileProvider>
    </ThemeProvider>
  );
}
