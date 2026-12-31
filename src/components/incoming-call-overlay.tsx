import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui';
import { colors, fonts, radius, shadow } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useEmergencies } from '@/contexts/emergency-context';
import { api, ApiError, type Emergency } from '@/lib/api';
import { CATEGORY_META, formatDateTimeWib, timeAgo } from '@/lib/format';
import { useSirenSound } from '@/lib/use-siren-sound';

/**
 * Layar penuh "PANGGILAN DARURAT" saat ada warga lain yang menekan tombol darurat.
 * Memakai getaran + suara sirine + dering visual agar warga segera menyadari darurat.
 */
export function IncomingCallOverlay() {
  const { incoming, dismissIncoming } = useEmergencies();

  if (!incoming) return null;

  // key memastikan status lokal (error/loading) selalu segar untuk setiap panggilan baru.
  return <IncomingCall key={incoming.id} emergency={incoming} onDismiss={dismissIncoming} />;
}

function IncomingCall({
  emergency,
  onDismiss,
}: {
  emergency: Emergency;
  onDismiss: () => void;
}) {
  const { token } = useAuth();
  const { refreshActive } = useEmergencies();

  const [responding, setResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pulse] = useState(() => new Animated.Value(0));

  useSirenSound(true);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      Vibration.vibrate([0, 900, 400], true);
    }

    const useNativeDriver = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.ease),
        useNativeDriver,
      }),
    );
    pulse.setValue(0);
    loop.start();

    return () => {
      loop.stop();
      pulse.setValue(0);
      if (Platform.OS !== 'web') Vibration.cancel();
    };
  }, [pulse]);

  const category = CATEGORY_META[emergency.category] ?? CATEGORY_META.lainnya;
  const victimName = emergency.user?.name ?? 'Warga';
  const victimAlamat = emergency.user?.alamat ?? emergency.perumahan?.nama ?? '';

  const handleRespond = async () => {
    if (!token || responding) return;
    setResponding(true);
    setError(null);
    try {
      await api.respondEmergency(token, emergency.id);
      onDismiss();
      void refreshActive();
      router.push({ pathname: '/emergency/[id]', params: { id: String(emergency.id) } });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 422 || err.status === 404)) {
        // Panggilan sudah selesai/dibatalkan sebelum sempat dijawab.
        onDismiss();
        void refreshActive();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Gagal mengirim jawaban. Coba lagi.');
      setResponding(false);
    }
  };

  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onDismiss}>
      <StatusBar style="light" />
      <View style={styles.root}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.top}>
            <Text style={styles.eyebrow}>PANGGILAN DARURAT</Text>
            <View style={styles.categoryPill}>
              <Icon name={category.icon} size={18} color="#FFFFFF" />
              <Text style={styles.categoryText}>{category.label}</Text>
            </View>
          </View>

          <View style={styles.center}>
            <View style={styles.iconWrap}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.pulseRing,
                  {
                    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }),
                    transform: [
                      {
                        scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }),
                      },
                    ],
                  },
                ]}
              />
              <View style={styles.iconCircle}>
                <Icon name="bell-ring" size={54} color={colors.primary} />
              </View>
            </View>

            <Text style={styles.victimName} numberOfLines={2}>
              {victimName}
            </Text>
            {victimAlamat ? <Text style={styles.victimAlamat}>{victimAlamat}</Text> : null}
            {emergency.perumahan?.nama ? (
              <Text style={styles.victimPerumahan}>{emergency.perumahan.nama}</Text>
            ) : null}

            <View style={styles.messageBox}>
              <Text style={styles.messageText}>{emergency.message}</Text>
            </View>

            <Text style={styles.timeText}>
              {timeAgo(emergency.triggered_at)} • {formatDateTimeWib(emergency.triggered_at)}
            </Text>
          </View>

          <View style={styles.bottom}>
            {error ? (
              <View style={styles.errorBox}>
                <Icon name="alert-circle" size={20} color={colors.dangerDark} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => {
                void handleRespond();
              }}
              disabled={responding}
              accessibilityRole="button"
              accessibilityLabel="Saya datang membantu"
              accessibilityState={{ disabled: responding, busy: responding }}
              style={({ pressed }) => [
                styles.respondButton,
                pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
                responding ? { opacity: 0.75 } : null,
              ]}>
              <Icon name="walk" size={26} color={colors.primary} />
              <Text style={styles.respondText}>
                {responding ? 'MENGIRIM...' : 'SAYA DATANG'}
              </Text>
            </Pressable>

            <Pressable
              onPress={onDismiss}
              disabled={responding}
              accessibilityRole="button"
              accessibilityLabel="Tutup panggilan darurat"
              style={({ pressed }) => [
                styles.closeButton,
                pressed ? { backgroundColor: 'rgba(255,255,255,0.16)' } : null,
              ]}>
              <Icon name="close" size={22} color="#FFFFFF" />
              <Text style={styles.closeText}>TUTUP</Text>
            </Pressable>

            <Text style={styles.hintText}>
              {'Ketuk "SAYA DATANG" agar korban tahu Anda sedang menuju lokasinya.'}
            </Text>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.primary },
  safe: { flex: 1, paddingHorizontal: 20, paddingVertical: 12 },

  top: { alignItems: 'center', gap: 10, paddingTop: 8 },
  eyebrow: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 2.2,
    color: 'rgba(255,255,255,0.92)',
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
  },
  categoryText: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
  },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  iconWrap: {
    width: 150,
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  pulseRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  iconCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  victimName: {
    fontFamily: fonts.headline,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  victimAlamat: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(255,255,255,0.94)',
    textAlign: 'center',
    marginTop: 2,
  },
  victimPerumahan: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
  messageBox: {
    marginTop: 12,
    alignSelf: 'stretch',
    padding: 16,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  messageText: {
    fontFamily: fonts.bodySemi,
    fontSize: 19,
    lineHeight: 28,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  timeText: {
    marginTop: 10,
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    color: 'rgba(255,255,255,0.88)',
    textAlign: 'center',
  },

  bottom: { gap: 12, paddingBottom: 6 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
  },
  errorText: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    lineHeight: 20,
    color: colors.dangerDark,
  },
  respondButton: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: radius.pill,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    ...shadow.raised,
  },
  respondText: {
    fontFamily: fonts.headline,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: colors.primary,
  },
  closeButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 16,
  },
  closeText: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: '#FFFFFF',
  },
  hintText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
});
