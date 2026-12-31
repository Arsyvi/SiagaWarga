import { Redirect } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, type ScrollViewInstance } from 'react-native';

import { PerumahanPanel } from '@/components/perumahan-panel';
import { IconButton, Screen, ScreenHeader } from '@/components/ui';
import { useAuth } from '@/contexts/auth-context';
import { isStaffRole } from '@/lib/format';

export default function PerumahanScreen() {
  const { user } = useAuth();

  if (!user || !isStaffRole(user.role)) {
    return <Redirect href="/" />;
  }

  return <PerumahanContent />;
}

function PerumahanContent() {
  const { token, user } = useAuth();
  const tokenValue = token as string;
  const [reloadSignal, setReloadSignal] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Data Perumahan"
        subtitle={
          user?.role === 'owner'
            ? 'Owner • Semua perumahan'
            : `Admin • ${user?.perumahan?.nama ?? 'Perumahan Anda'}`
        }
        right={
          <IconButton
            icon="refresh"
            onPress={() => setReloadSignal((value) => value + 1)}
            accessibilityLabel="Muat ulang data perumahan"
          />
        }
      />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <PerumahanPanel
          token={tokenValue}
          reloadSignal={reloadSignal}
          onFormFocus={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 28,
  },
});
