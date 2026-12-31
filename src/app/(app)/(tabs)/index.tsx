import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  Badge,
  Banner,
  BrandLogo,
  Button,
  Icon,
  Screen,
  ScreenFooter,
} from '@/components/ui';
import { colors, fonts, radius, shadow, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useEmergencies } from '@/contexts/emergency-context';
import { api, ApiError, type Emergency } from '@/lib/api';
import {
  CATEGORY_META,
  DEFAULT_PANIC_MESSAGES,
  formatDateTimeWib,
  initialsOf,
  timeAgo,
} from '@/lib/format';

const DRAFT_MAX = 120;
/** Pelindung kaca menutup otomatis bila tombol tidak ditekan lagi. */
const GLASS_AUTO_CLOSE_SECONDS = 5;

export default function HomeScreen() {
  const { user, token, refreshUser } = useAuth();
  const { ownActive, otherActives, loadingActive, refreshActive } = useEmergencies();

  const [actionError, setActionError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);

  const [glassOpen, setGlassOpen] = useState(false);
  const [glassCountdown, setGlassCountdown] = useState(0);
  const [glassAnim] = useState(() => new Animated.Value(0));
  const autoCloseRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [draftMessage, setDraftMessage] = useState('');
  const [draftFocused, setDraftFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshUser();
      void refreshActive();
    }, [refreshUser, refreshActive]),
  );

  useEffect(
    () => () => {
      if (autoCloseRef.current) clearTimeout(autoCloseRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    },
    [],
  );

  if (!user || !token) return null;

  const suspended = user.is_suspended;
  const customMessage = (user.panic_message ?? '').trim();
  const activeMessageLabel =
    draftMessage.trim() || customMessage || DEFAULT_PANIC_MESSAGES.lainnya;

  const clearGlassTimers = () => {
    if (autoCloseRef.current) {
      clearTimeout(autoCloseRef.current);
      autoCloseRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  };

  const resetGlass = () => {
    clearGlassTimers();
    setGlassOpen(false);
    setGlassCountdown(0);
    glassAnim.setValue(0);
  };

  const closeGlass = () => {
    clearGlassTimers();
    setGlassOpen(false);
    setGlassCountdown(0);
    Animated.timing(glassAnim, {
      toValue: 0,
      duration: 200,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  };

  const openGlass = () => {
    if (suspended || sendingRef.current) return;
    clearGlassTimers();
    setActionError(null);
    setGlassOpen(true);
    setGlassCountdown(GLASS_AUTO_CLOSE_SECONDS);
    Animated.timing(glassAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();

    // Jika warga tidak menekan tombol lagi dalam 5 detik, pelindung menutup sendiri.
    autoCloseRef.current = setTimeout(() => {
      closeGlass();
    }, GLASS_AUTO_CLOSE_SECONDS * 1000);
    countdownRef.current = setInterval(() => {
      setGlassCountdown((value) => (value > 1 ? value - 1 : 0));
    }, 1000);
  };

  // Tekanan kedua langsung mengirim panggilan darurat tanpa menu konfirmasi.
  const triggerPanic = async () => {
    if (!glassOpen || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setActionError(null);
    clearGlassTimers();

    try {
      const emergency = await api.triggerEmergency(token, {
        category: 'lainnya',
        message: activeMessageLabel,
      });
      resetGlass();
      void refreshActive();
      void refreshUser();
      router.push({ pathname: '/emergency/[id]', params: { id: String(emergency.id) } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data?.emergency) {
        // Masih ada panggilan aktif milik sendiri: langsung buka detailnya.
        resetGlass();
        void refreshActive();
        router.push({
          pathname: '/emergency/[id]',
          params: { id: String(err.data.emergency.id) },
        });
      } else if (err instanceof ApiError && err.status === 403) {
        resetGlass();
        setActionError(err.message);
        void refreshUser();
        void refreshActive();
      } else {
        resetGlass();
        setActionError(
          err instanceof ApiError ? err.message : 'Gagal mengirim panggilan darurat. Coba lagi.',
        );
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const openDetail = (id: number) => {
    router.push({ pathname: '/emergency/[id]', params: { id: String(id) } });
  };

  const glassRotate = glassAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '76deg'],
  });
  const glassOpacity = glassAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  const perumahanName = user.perumahan?.nama ?? 'SiagaWarga';
  const locationText = user.alamat
    ? `${user.alamat}${user.perumahan?.nama ? `, ${user.perumahan.nama}` : ''}`
    : perumahanName;

  const statusBadge = suspended
    ? { tone: 'warning' as const, dot: colors.warning, label: 'Tombol Darurat Dibekukan' }
    : loadingActive && otherActives.length === 0
      ? { tone: 'neutral' as const, dot: colors.outline, label: 'Memeriksa kondisi perumahan...' }
      : otherActives.length > 0
        ? {
            tone: 'warning' as const,
            dot: colors.warning,
            label: `${otherActives.length} panggilan warga aktif`,
          }
        : { tone: 'success' as const, dot: colors.success, label: 'Warga & Pak RT Siaga' };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topHeader}>
        <View style={styles.brandGroup}>
          <BrandLogo size={40} borderRadius={16} />
          <View style={styles.brandText}>
            <Text style={typography.headlineMd} numberOfLines={1}>
              SiagaWarga
            </Text>
            <Text style={styles.brandSubtitle} numberOfLines={1}>
              {perumahanName}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/riwayat')}
            style={({ pressed }) => [
              styles.historyPill,
              pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Buka riwayat siaga">
            <Icon name="history" size={17} color={colors.onSurface} />
            <Text style={styles.historyPillText}>Riwayat</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/akun')}
            style={({ pressed }) => [
              styles.avatarButton,
              pressed ? { backgroundColor: colors.surfaceContainer } : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Profil ${user.name}`}>
            <Text style={styles.avatarInitials}>{initialsOf(user.name)}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {suspended ? (
          <Banner
            tone="warning"
            icon="lock-outline"
            title="Akun Anda Disuspend"
            message={`Tombol darurat dinonaktifkan sampai ${formatDateTimeWib(
              user.suspended_until,
            )}.${user.suspension_reason ? ` Alasan: ${user.suspension_reason}` : ''}`}
          />
        ) : null}

        {actionError ? <Banner tone="danger" message={actionError} /> : null}

        {/* Siaga tetangga: panggilan darurat warga lain */}
        {otherActives.length > 0 ? (
          <View style={styles.alertList}>
            {otherActives.map((emergency: Emergency) => {
              const meta = CATEGORY_META[emergency.category] ?? CATEGORY_META.lainnya;
              const name = emergency.user?.name ?? 'Warga';
              const alamat = emergency.user?.alamat ? ` (${emergency.user.alamat})` : '';
              return (
                <View key={emergency.id} style={styles.alertCard} accessibilityRole="alert">
                  <Icon name="bullhorn" size={22} color={colors.warningDark} />
                  <View style={styles.alertBody}>
                    <Text style={styles.alertLabel} numberOfLines={1}>
                      Siaga Tetangga • {timeAgo(emergency.triggered_at)}
                      {emergency.responded_by_me ? ' • Anda menuju lokasi' : ''}
                    </Text>
                    <Text style={styles.alertMessage} numberOfLines={2}>
                      {name}
                      {alamat} butuh bantuan {meta.label.toLowerCase()}.
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => openDetail(emergency.id)}
                    style={({ pressed }) => [
                      styles.checkButton,
                      pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Cek panggilan darurat ${name}`}>
                    <Text style={styles.checkButtonText}>Cek</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}

        {ownActive ? (
          <View style={styles.ownCard}>
            <View style={styles.ownHeader}>
              <View style={styles.ownIcon}>
                <Icon name="alarm-light" size={26} color="#FFFFFF" />
              </View>
              <View style={styles.flex}>
                <Text style={styles.ownEyebrow}>PANGGILAN DARURAT ANDA AKTIF</Text>
                <Text style={styles.ownCategory}>
                  {(CATEGORY_META[ownActive.category] ?? CATEGORY_META.lainnya).label}
                </Text>
              </View>
            </View>
            <Text style={styles.ownMessage}>{ownActive.message}</Text>
            <View style={styles.ownMetaRow}>
              <Icon name="account-group" size={18} color="#FFFFFF" />
              <Text style={styles.ownMetaText}>
                {ownActive.responses_count
                  ? `${ownActive.responses_count} warga sedang menuju lokasi Anda`
                  : 'Menunggu warga datang. Tetap tenang.'}
              </Text>
            </View>
            <Text style={styles.ownTime}>
              Dikirim {timeAgo(ownActive.triggered_at)} •{' '}
              {formatDateTimeWib(ownActive.triggered_at)}
            </Text>
            <Button
              title="Lihat Warga yang Datang"
              variant="secondary"
              size="md"
              iconRight="arrow-right"
              onPress={() => openDetail(ownActive.id)}
            />
          </View>
        ) : (
          <View style={styles.panicSection}>
            <Badge tone={statusBadge.tone} dot={statusBadge.dot} label={statusBadge.label} />

            <View style={styles.panicContainer}>
              {!suspended && glassOpen ? (
                <Pressable
                  onPress={closeGlass}
                  style={({ pressed }) => [
                    styles.closeGlassButton,
                    pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Tutup pelindung tombol darurat">
                  <Text style={styles.closeGlassText}>Tutup</Text>
                </Pressable>
              ) : null}

              <View style={styles.buttonWell}>
                {suspended ? (
                  <View
                    style={[styles.panicButton, styles.panicButtonDisabled]}
                    accessibilityRole="button"
                    accessibilityLabel="Tombol darurat dibekukan sementara"
                    accessibilityState={{ disabled: true }}>
                    <Icon name="lock-outline" size={40} color={colors.onSurfaceVariant} />
                    <Text style={[styles.panicTitle, { color: colors.onSurfaceVariant }]}>
                      DIBEKUKAN
                    </Text>
                    <Text style={[styles.panicSub, { color: colors.onSurfaceVariant }]}>
                      Sementara tidak aktif
                    </Text>
                  </View>
                ) : (
                  <>
                    <Pressable
                      onPress={() => {
                        if (sendingRef.current) return;
                        if (glassOpen) void triggerPanic();
                        else openGlass();
                      }}
                      disabled={!glassOpen || sending}
                      accessibilityRole="button"
                      accessibilityLabel={
                        glassOpen
                          ? 'Tombol darurat. Tekan untuk langsung mengirim panggilan darurat.'
                          : 'Tombol darurat di balik pelindung kaca'
                      }
                      accessibilityState={{ disabled: !glassOpen || sending, busy: sending }}
                      testID="panic-button"
                      style={({ pressed }) => [
                        styles.panicButton,
                        pressed && glassOpen && !sending
                          ? { backgroundColor: colors.primaryContainer }
                          : null,
                      ]}>
                      {sending ? (
                        <Icon name="loading" size={38} color="#FFFFFF" />
                      ) : (
                        <Icon name="alarm-light" size={40} color="#FFFFFF" />
                      )}
                      <Text style={styles.panicTitle}>DARURAT</Text>
                      <Text style={styles.panicSub}>
                        {sending ? 'Mengirim panggilan...' : 'Tekan 2x aktifkan'}
                      </Text>
                    </Pressable>

                    <Animated.View
                      pointerEvents={glassOpen ? 'none' : 'auto'}
                      style={[
                        styles.glassCover,
                        {
                          opacity: glassOpacity,
                          transform: [{ perspective: 700 }, { rotateX: glassRotate }],
                        },
                      ]}>
                      <Pressable
                        onPress={openGlass}
                        style={styles.glassPressable}
                        accessibilityRole="button"
                        accessibilityLabel="Tekan sekali untuk membuka pelindung kaca tombol darurat"
                        testID="panic-glass-cover">
                        <View style={styles.glassHinge} />
                        <View style={styles.glassGrip} />
                      </Pressable>
                    </Animated.View>
                  </>
                )}
              </View>

              {!suspended && glassOpen ? (
                <View style={styles.glassTimerRow} accessibilityLiveRegion="polite">
                  <Icon name="clock-outline" size={14} color={colors.warningDark} />
                  <Text style={styles.glassTimerText}>
                    Otomatis menutup dalam {Math.max(1, glassCountdown)} dtk
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.messagePill}>
              <View style={styles.flex}>
                <Text style={styles.messagePillLabel}>Pesan otomatis saat ditekan:</Text>
                <Text style={styles.messagePillValue} numberOfLines={2}>
                  {activeMessageLabel}
                </Text>
              </View>
              <Icon name="volume-high" size={20} color={colors.primary} />
            </View>
          </View>
        )}

        {/* Custom pesan darurat */}
        <View style={styles.customSection}>
          <View style={styles.customHeader}>
            <Text style={typography.titleMd}>Custom Pesan Darurat</Text>
            <Text style={styles.customOptional}>Opsional</Text>
          </View>
          <View style={[styles.customBox, draftFocused ? styles.customBoxFocused : null]}>
            <View style={styles.customInputRow}>
              <Icon
                name="pencil-outline"
                size={20}
                color={colors.primary}
                style={styles.customIcon}
              />
              <TextInput
                value={draftMessage}
                onChangeText={setDraftMessage}
                multiline
                maxLength={DRAFT_MAX}
                placeholder="Tulis pesan darurat sendiri, atau biarkan kosong untuk pesan cepat..."
                placeholderTextColor={colors.onSurfaceVariant}
                onFocus={() => setDraftFocused(true)}
                onBlur={() => setDraftFocused(false)}
                style={styles.customInput}
                textAlignVertical="top"
                accessibilityLabel="Custom pesan darurat"
              />
            </View>
            <View style={styles.customFooter}>
              <Text style={styles.customFooterHint}>Kosong = kirim pesan darurat standar</Text>
              {draftMessage.length > 0 ? (
                <Pressable
                  onPress={() => setDraftMessage('')}
                  hitSlop={8}
                  style={styles.clearDraft}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus custom pesan darurat">
                  <Text style={styles.clearDraftText}>Hapus</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </ScrollView>

      <ScreenFooter text={locationText} right="GPS AKTIF" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },

  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  brandText: { flex: 1, minWidth: 0 },
  brandSubtitle: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  historyPill: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  historyPillText: {
    ...typography.labelSm,
    color: colors.onSurface,
  },
  avatarButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  avatarInitials: {
    fontFamily: fonts.headlineSemi,
    fontSize: 15,
    lineHeight: 20,
    color: colors.onSurface,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 20,
    gap: 20,
  },

  alertList: { gap: 8 },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  alertBody: { flex: 1, minWidth: 0, gap: 2 },
  alertLabel: {
    ...typography.labelSm,
    color: colors.warningDark,
  },
  alertMessage: {
    ...typography.bodyMd,
    color: colors.warningDark,
  },
  checkButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkButtonText: {
    ...typography.labelSm,
    color: colors.onSurface,
  },

  ownCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: 20,
    gap: 12,
    ...shadow.primary,
  },
  ownHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ownIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryContainer,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownEyebrow: {
    ...typography.labelSm,
    color: 'rgba(255,255,255,0.9)',
  },
  ownCategory: {
    ...typography.headlineLgMobile,
    color: '#FFFFFF',
  },
  ownMessage: {
    ...typography.bodyLg,
    color: 'rgba(255,255,255,0.96)',
  },
  ownMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ownMetaText: {
    ...typography.bodyMdMedium,
    color: '#FFFFFF',
    flex: 1,
  },
  ownTime: {
    ...typography.labelSm,
    color: 'rgba(255,255,255,0.85)',
  },

  panicSection: {
    alignItems: 'center',
    gap: 16,
    paddingVertical: 4,
  },
  panicContainer: {
    width: '100%',
    maxWidth: 260,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 2,
    borderColor: colors.outlineVariant,
    padding: 16,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#281715',
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  closeGlassButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  closeGlassText: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  glassTimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.warningSoft,
  },
  glassTimerText: {
    ...typography.labelSm,
    color: colors.warningDark,
  },
  buttonWell: {
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: colors.surfaceContainerHigh,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  panicButton: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 10,
    ...shadow.primary,
  },
  panicButtonDisabled: {
    backgroundColor: colors.surfaceContainerHighest,
    shadowOpacity: 0,
    elevation: 0,
  },
  panicTitle: {
    fontFamily: fonts.headlineSemi,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  panicSub: {
    ...typography.labelSm,
    color: 'rgba(255,255,255,0.95)',
    textAlign: 'center',
  },
  glassCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 2,
    borderColor: colors.outline,
    overflow: 'hidden',
  },
  glassPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 8,
  },
  glassHinge: {
    width: 56,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.outlineVariant,
  },
  glassGrip: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.outlineVariant,
    opacity: 0.8,
  },
  messagePill: {
    width: '100%',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  messagePillLabel: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  messagePillValue: {
    ...typography.titleMd,
    color: colors.primary,
    marginTop: 1,
  },

  customSection: { gap: 8 },
  customHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  customOptional: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  customBox: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 8,
  },
  customBoxFocused: { borderColor: colors.primary },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  customIcon: { marginTop: 2 },
  customInput: {
    flex: 1,
    minHeight: 48,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
    padding: 0,
  },
  customFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  customFooterHint: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  clearDraft: {
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  clearDraftText: {
    ...typography.labelSm,
    color: colors.primary,
  },
});
