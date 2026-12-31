import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  InstrumentSans_400Regular,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { SpaceMono_700Bold } from '@expo-google-fonts/space-mono';

import { SplashView } from '@/components/splash-view';
import { BrandLogo, Button } from '@/components/ui';
import { colors, typography } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/contexts/auth-context';

SplashScreen.preventAutoHideAsync().catch(() => {});

const MIN_SPLASH_MS = 1100;

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

function RootNavigator() {
  const { token, user, isLoading, bootError, retryBoot, logout } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    InstrumentSans_400Regular,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    SpaceMono_700Bold,
    ...MaterialCommunityIcons.font,
  });
  const [minSplashDone, setMinSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinSplashDone(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  const fontsReady = fontsLoaded || !!fontError;
  const ready = !isLoading && fontsReady && minSplashDone;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  // Tampilkan layar pembuka SiagaWarga selama memuat font & memulihkan sesi.
  if (!ready) {
    return (
      <SplashView message={!fontsReady ? 'Menyiapkan tampilan...' : undefined} />
    );
  }

  if (bootError) {
    return (
      <SafeAreaView style={styles.bootError}>
        <BrandLogo size={72} borderRadius={20} />
        <Text style={[typography.headlineLgMobile, styles.bootErrorTitle]}>
          Tidak Dapat Terhubung
        </Text>
        <Text style={[typography.bodyMd, styles.bootErrorText]}>{bootError}</Text>
        <View style={styles.bootErrorActions}>
          <Button title="Coba Lagi" icon="refresh" onPress={retryBoot} />
          <Button
            title="Keluar"
            variant="secondary"
            onPress={() => {
              void logout();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isAuthenticated = !!token && !!user;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Protected guard={isAuthenticated} redirectTo="(auth)">
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!isAuthenticated} redirectTo="(app)">
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  bootError: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  bootErrorTitle: {
    textAlign: 'center',
    marginTop: 12,
  },
  bootErrorText: {
    textAlign: 'center',
    color: colors.onSurfaceVariant,
  },
  bootErrorActions: {
    alignSelf: 'stretch',
    gap: 12,
    marginTop: 16,
  },
});
