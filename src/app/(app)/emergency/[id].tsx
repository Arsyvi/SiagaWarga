import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';

import {
  AppModal,
  Avatar,
  Badge,
  Banner,
  Button,
  Icon,
  IconButton,
  LoadingView,
  ModalActions,
  Screen,
} from '@/components/ui';
import { colors, fonts, radius, shadow, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useEmergencies } from '@/contexts/emergency-context';
import { api, ApiError, type Emergency } from '@/lib/api';
import {
  CATEGORY_META,
  formatDateTimeWib,
  formatDurationClock,
  formatTimeWib,
  isStaffRole,
  timeAgo,
} from '@/lib/format';
import { useSirenSound } from '@/lib/use-siren-sound';

const POLL_INTERVAL_MS = 4000;

type ActionKind = 'respond' | 'resolve' | null;

export default function EmergencyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const emergencyId = Number(id);
  const validId = Number.isInteger(emergencyId) && emergencyId > 0;

  const { user, token, refreshUser } = useAuth();
  const { refreshActive } = useEmergencies();

  const [emergency, setEmergency] = useState<Emergency | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acting, setActing] = useState<ActionKind>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const [sirenOn, setSirenOn] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  const loadSeq = useRef(0);
  const hasDataRef = useRef(false);
  const activeRef = useRef(true);

  const load = useCallback(
    async (silent: boolean) => {
      if (!token || !validId) {
        setLoading(false);
        if (!validId) setLoadError('Panggilan darurat tidak ditemukan.');
        return;
      }
      const seq = ++loadSeq.current;
      try {
        const data = await api.getEmergency(token, emergencyId);
        if (seq !== loadSeq.current) return;
        setEmergency(data);
        hasDataRef.current = true;
        activeRef.current = data.is_active;
        setLoadError(null);
        // Pastikan indikator muat selesai juga bila permintaan senyap lebih dulu
        // selesai sebelum permintaan awal (mis. focus effect berjalan ulang).
        setLoading(false);
      } catch (err) {
        if (seq !== loadSeq.current) return;
        if (!silent) {
          setLoadError(
            err instanceof ApiError ? err.message : 'Gagal memuat detail panggilan darurat.',
          );
        }
      } finally {
        if (seq === loadSeq.current && !silent) setLoading(false);
      }
    },
    [token, validId, emergencyId],
  );

  useFocusEffect(
    useCallback(() => {
      setActionError(null);
      void load(hasDataRef.current);
      const timer = setInterval(() => {
        if (activeRef.current) void load(true);
      }, POLL_INTERVAL_MS);

      return () => {
        clearInterval(timer);
        loadSeq.current += 1;
      };
    }, [load]),
  );

  const isActive = emergency?.is_active ?? false;
  const isMine = emergency?.is_mine ?? false;

  // Suara & getaran sirine untuk korban selama siaga aktif.
  useSirenSound(isActive && isMine && sirenOn);

  // Timer durasi siaga aktif (mm:ss).
  useEffect(() => {
    if (!isActive) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isActive]);

  // Getaran sirine untuk korban selama siaga aktif.
  useEffect(() => {
    if (!isActive || !isMine || !sirenOn) return;
    if (Platform.OS === 'android') {
      Vibration.vibrate([0, 500, 300, 500, 900], true);
    } else if (Platform.OS === 'ios') {
      Vibration.vibrate();
    }
    return () => {
      if (Platform.OS !== 'web') Vibration.cancel();
    };
  }, [isActive, isMine, sirenOn]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!user || !token) return null;

  const elapsedSeconds = emergency
    ? Math.max(0, Math.floor((now - new Date(emergency.triggered_at).getTime()) / 1000))
    : 0;

  const handleRespond = async () => {
    if (!emergency || acting) return;
    setActing('respond');
    setActionError(null);
    try {
      const updated = emergency.responded_by_me
        ? await api.cancelRespond(token, emergency.id)
        : await api.respondEmergency(token, emergency.id);
      setEmergency(updated);
      activeRef.current = updated.is_active;
      void refreshActive();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 422 || err.status === 404)) {
        // Panggilan mungkin sudah selesai: muat ulang data terbaru.
        void load(true);
        void refreshActive();
      }
      setActionError(
        err instanceof ApiError ? err.message : 'Gagal mengirim jawaban. Silakan coba lagi.',
      );
    } finally {
      setActing(null);
    }
  };

  const openResolveConfirm = () => {
    setResolveError(null);
    setConfirmVisible(true);
  };

  const closeResolveConfirm = () => {
    if (acting === 'resolve') return;
    setConfirmVisible(false);
    setResolveError(null);
  };

  const handleResolve = async () => {
    if (!emergency || acting) return;
    setActing('resolve');
    setResolveError(null);
    try {
      const updated = await api.resolveEmergency(token, emergency.id);
      setEmergency(updated);
      activeRef.current = false;
      setConfirmVisible(false);
      void refreshActive();
      void refreshUser();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 422 || err.status === 404)) {
        setConfirmVisible(false);
        void load(true);
        void refreshActive();
        setActionError(err.message);
      } else {
        setResolveError(
          err instanceof ApiError ? err.message : 'Gagal mengakhiri panggilan. Silakan coba lagi.',
        );
      }
    } finally {
      setActing(null);
    }
  };

  const callVictim = async () => {
    const phone = emergency?.user?.phone;
    if (!phone) return;
    const url = `tel:${phone.replace(/[^+\d]/g, '')}`;
    try {
      await Linking.openURL(url);
    } catch {
      setActionError('Tidak dapat membuka aplikasi telepon di perangkat ini.');
    }
  };

  const renderHeader = () => {
    const badge =
      !emergency
        ? { label: 'MEMUAT', tone: 'neutral' as const, dot: colors.outline }
        : isActive
          ? { label: 'SIAGA AKTIF', tone: 'danger' as const, dot: colors.primary }
          : { label: 'AMAN TERKENDALI', tone: 'success' as const, dot: colors.success };
    return (
      <View style={styles.header}>
        <Badge tone={badge.tone} dot={badge.dot} label={badge.label} />
        <View style={styles.headerRight}>
          {emergency && isActive ? (
            <Text style={styles.timer}>{formatDurationClock(elapsedSeconds)}</Text>
          ) : null}
          <IconButton
            icon="close"
            onPress={goBack}
            size={40}
            iconSize={20}
            accessibilityLabel="Kembali ke beranda"
          />
        </View>
      </View>
    );
  };

  const renderBody = () => {
    if (loading) {
      return <LoadingView message="Memuat detail panggilan..." />;
    }

    if (!emergency) {
      return (
        <View style={styles.centerContent}>
          <Banner
            tone="danger"
            title="Tidak Dapat Memuat Data"
            message={loadError ?? 'Panggilan darurat tidak ditemukan.'}
          />
          <Button
            title="Coba Lagi"
            variant="primary"
            icon="refresh"
            onPress={() => {
              setLoading(true);
              void load(false);
            }}
          />
          <Button title="Kembali" variant="secondary" icon="arrow-left" onPress={goBack} />
        </View>
      );
    }

    const category = CATEGORY_META[emergency.category] ?? CATEGORY_META.lainnya;
    const victimName = emergency.user?.name ?? 'Warga';
    const victimPhone = emergency.user?.phone ?? null;
    const responders = emergency.responders ?? [];
    const canCall = isActive && !isMine && !!victimPhone;

    const locationParts = [emergency.user?.alamat, emergency.perumahan?.nama].filter(Boolean);
    const locationText = locationParts.length > 0 ? locationParts.join(', ') : 'Perumahan Anda';

    const emptyRespondersText = isActive
      ? isMine
        ? 'Belum ada warga yang menyatakan datang. Tetap tenang, panggilan Anda sudah tampil di perangkat warga lain.'
        : 'Belum ada warga yang menyatakan datang. Jadilah yang pertama menolong!'
      : 'Tidak ada warga yang tercatat membantu pada panggilan ini.';

    const resolvedText = `Selesai ${formatDateTimeWib(emergency.resolved_at)}${
      emergency.resolved_by
        ? ` oleh ${emergency.resolved_by.id === user.id ? 'Anda' : emergency.resolved_by.name}`
        : ''
    }`;

    return (
      <>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {actionError ? <Banner tone="danger" message={actionError} /> : null}
          {loadError && !actionError ? <Banner tone="warning" message={loadError} /> : null}

          {isActive ? (
            isMine ? (
              <View style={styles.sirenCard}>
                <View style={styles.sirenIcon}>
                  <Icon name="bell-ring" size={34} color="#FFFFFF" />
                </View>
                <View style={styles.sirenTextWrap}>
                  <Text style={styles.sirenTitle}>Sirine Warga Berbunyi</Text>
                  <Text style={styles.sirenSubtitle}>
                    Suara sirine berbunyi di perangkat ini dan panggilan tampil di perangkat warga{' '}
                    {emergency.perumahan?.nama ?? 'perumahan Anda'}
                  </Text>
                </View>
                <Button
                  title={sirenOn ? 'Matikan Sirine' : 'Nyalakan Sirine'}
                  variant="secondary"
                  size="md"
                  icon={sirenOn ? 'volume-off' : 'volume-high'}
                  onPress={() => setSirenOn((value) => !value)}
                  style={styles.sirenButton}
                />
              </View>
            ) : (
              <View style={styles.sirenCard}>
                <View style={styles.sirenIcon}>
                  <Icon name="bell-ring" size={32} color="#FFFFFF" />
                </View>
                <View style={styles.sirenTextWrap}>
                  <Text style={styles.sirenTitle}>{victimName} Butuh Bantuan</Text>
                  <Text style={styles.sirenSubtitle}>
                    {category.label} • {timeAgo(emergency.triggered_at)}
                  </Text>
                </View>
                {canCall ? (
                  <Button
                    title="Telepon Korban"
                    variant="secondary"
                    size="md"
                    icon="phone"
                    onPress={() => void callVictim()}
                    style={styles.sirenButton}
                  />
                ) : null}
              </View>
            )
          ) : (
            <View style={styles.resolvedCard}>
              <View style={styles.resolvedIcon}>
                <Icon name="check-circle" size={32} color={colors.success} />
              </View>
              <Text style={styles.resolvedTitle}>Aman Terkendali</Text>
              <Text style={styles.resolvedSubtitle}>{resolvedText}</Text>
            </View>
          )}

          {/* Kartu pesan panic */}
          <View style={styles.messageCard}>
            <View style={styles.messageHeader}>
              <View style={styles.messageTitleWrap}>
                <Icon name={category.icon} size={20} color={colors.primary} />
                <Text style={styles.messageTitle} numberOfLines={1}>
                  Pesan Panic • {category.label}
                </Text>
              </View>
              <Text style={styles.messageTime}>{formatTimeWib(emergency.triggered_at)}</Text>
            </View>

            <Text style={styles.messageBody}>{emergency.message}</Text>

            {!isMine ? (
              <View style={styles.senderRow}>
                <Icon name="account" size={17} color={colors.onSurfaceVariant} />
                <Text style={styles.senderText} numberOfLines={1}>
                  {victimName}
                  {isMine ? ' (Anda)' : ''}
                  {emergency.user?.alamat ? ` • ${emergency.user.alamat}` : ''}
                </Text>
              </View>
            ) : null}

            <View style={styles.locationRow}>
              <Icon name="map-marker" size={18} color={colors.onSurfaceVariant} />
              <Text style={styles.locationText}>Lokasi terkirim: {locationText}</Text>
            </View>

            {!isActive ? (
              <View style={styles.resolvedBox}>
                <Icon name="check-circle" size={18} color={colors.successDark} />
                <Text style={styles.resolvedBoxText}>{resolvedText}</Text>
              </View>
            ) : null}
          </View>

          {/* Warga & petugas yang merespons */}
          <View style={styles.respondersSection}>
            <View style={styles.respondersHeader}>
              <Text style={typography.titleMd}>Warga &amp; Petugas Merespons</Text>
              <Text style={styles.respondersCount}>
                {responders.length > 0
                  ? `${responders.length} ${isActive ? 'menuju lokasi' : 'membantu'}`
                  : 'Belum ada'}
              </Text>
            </View>

            {responders.length === 0 ? (
              <View style={styles.emptyResponders}>
                <Text style={styles.emptyRespondersText}>{emptyRespondersText}</Text>
              </View>
            ) : (
              <View style={styles.responderList}>
                {responders.map((responder, index) => {
                  const isSelf = responder.user_id === user.id;
                  return (
                    <View key={responder.id} style={styles.responderCard}>
                      <View style={styles.responderLeft}>
                        <Avatar
                          name={responder.name ?? 'Warga'}
                          size={40}
                          tone={isSelf ? 'primary' : index === 0 ? 'success' : 'neutral'}
                        />
                        <View style={styles.flex}>
                          <Text style={typography.titleMd} numberOfLines={1}>
                            {responder.name ?? 'Warga'}
                            {isSelf ? ' (Anda)' : ''}
                          </Text>
                          <Text style={styles.responderSub} numberOfLines={1}>
                            {timeAgo(responder.responded_at)} • Sedang menuju lokasi
                          </Text>
                        </View>
                      </View>
                      <View style={styles.responderBadge}>
                        <Icon name="check" size={20} color={colors.onSurface} />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>

        {/* Tombol aksi bawah */}
        <View style={styles.footerBar}>
          {isActive ? (
            isMine ? (
              <Button
                title="Tandai Aman Terkendali"
                variant="success"
                size="lg"
                icon="check-circle"
                onPress={openResolveConfirm}
              />
            ) : (
              <>
                {emergency.responded_by_me ? (
                  <Button
                    title="Batalkan Bantuan"
                    variant="outline"
                    icon="close-circle-outline"
                    loading={acting === 'respond'}
                    disabled={acting !== null}
                    onPress={() => {
                      void handleRespond();
                    }}
                  />
                ) : (
                  <Button
                    title="Saya Datang"
                    variant="panic"
                    size="lg"
                    icon="walk"
                    loading={acting === 'respond'}
                    disabled={acting !== null}
                    onPress={() => {
                      void handleRespond();
                    }}
                  />
                )}
                {isStaffRole(user.role) ? (
                  <Button
                    title="Tandai Selesai"
                    variant="secondary"
                    size="md"
                    icon="check-circle-outline"
                    loading={acting === 'resolve'}
                    disabled={acting !== null}
                    onPress={openResolveConfirm}
                  />
                ) : null}
              </>
            )
          ) : (
            <Button
              title="Kembali ke Beranda"
              variant="secondary"
              size="lg"
              icon="arrow-left"
              onPress={goBack}
            />
          )}
        </View>
      </>
    );
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      {renderHeader()}
      {renderBody()}

      <AppModal
        visible={confirmVisible}
        onClose={closeResolveConfirm}
        dismissible={acting !== 'resolve'}
        title={emergency?.is_mine ? 'Apakah Anda Sudah Aman?' : 'Tandai Panggilan Selesai?'}
        subtitle={
          emergency?.is_mine
            ? 'Panggilan darurat akan diakhiri dan warga tidak perlu lagi menuju lokasi Anda.'
            : 'Panggilan darurat akan diakhiri untuk semua warga. Pastikan korban sudah tertangani.'
        }>
        {resolveError ? <Banner tone="danger" message={resolveError} /> : null}
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={acting === 'resolve'}
            onPress={closeResolveConfirm}
            style={styles.flex}
          />
          <Button
            title={emergency?.is_mine ? 'Ya, Saya Aman' : 'Ya, Selesai'}
            variant="success"
            size="md"
            icon="check-circle"
            loading={acting === 'resolve'}
            onPress={() => {
              void handleResolve();
            }}
            style={styles.flexConfirm}
          />
        </ModalActions>
      </AppModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  flexConfirm: { flex: 1.4 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timer: {
    ...typography.monoMd,
    color: colors.onSurface,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 16,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },

  sirenCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: 20,
    alignItems: 'center',
    gap: 16,
    ...shadow.primary,
  },
  sirenIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryContainer,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sirenTextWrap: { alignItems: 'center', gap: 2 },
  sirenTitle: {
    ...typography.headlineLgMobile,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  sirenSubtitle: {
    ...typography.bodyMd,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
  },
  sirenButton: { alignSelf: 'stretch' },

  resolvedCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  resolvedIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  resolvedTitle: {
    ...typography.headlineLgMobile,
    color: colors.successDark,
    textAlign: 'center',
  },
  resolvedSubtitle: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },

  messageCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 20,
    gap: 10,
    ...shadow.card,
  },
  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  messageTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  messageTitle: {
    ...typography.titleMd,
    flexShrink: 1,
  },
  messageTime: {
    ...typography.monoMd,
    color: colors.onSurfaceVariant,
  },
  messageBody: {
    ...typography.bodyLg,
    color: colors.onSurface,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  senderText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  locationText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  resolvedBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.successSoft,
    borderRadius: radius.md,
    padding: 10,
  },
  resolvedBoxText: {
    ...typography.bodyMdMedium,
    color: colors.successDark,
    flex: 1,
  },

  respondersSection: { gap: 8 },
  respondersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  respondersCount: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.success,
  },
  emptyResponders: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
  },
  emptyRespondersText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
  },
  responderList: { gap: 8 },
  responderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
  },
  responderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  responderSub: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    marginTop: 1,
  },
  responderBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },

  footerBar: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 8,
  },
});
