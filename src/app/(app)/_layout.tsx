import { Stack } from 'expo-router';

import { IncomingCallOverlay } from '@/components/incoming-call-overlay';
import { colors } from '@/constants/theme';
import { EmergencyProvider } from '@/contexts/emergency-context';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function AppLayout() {
  return (
    <EmergencyProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="emergency/[id]" />
        <Stack.Screen name="perumahan" />
        <Stack.Screen name="warga/[id]" />
        <Stack.Screen name="peran" />
      </Stack>
      <IncomingCallOverlay />
    </EmergencyProvider>
  );
}
