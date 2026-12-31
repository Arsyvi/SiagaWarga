import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { PerumahanPanel } from '@/components/perumahan-panel';
import { SuspendModal } from '@/components/suspend-modal';
import {
  AppModal,
  Badge,
  Banner,
  Button,
  EmptyState,
  FilterChip,
  Icon,
  LoadingView,
  ModalActions,
  Screen,
  ScreenFooter,
  ScreenHeader,
  SearchField,
  SegmentedControl,
  type BadgeTone,
} from '@/components/ui';
import { colors, fonts, radius, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { api, ApiError, type Perumahan, type User } from '@/lib/api';
import {
  formatDateTimeWib,
  isStaffRole,
  remainingDays,
  roleLabel,
} from '@/lib/format';

type AdminTab = 'warga' | 'perumahan';

function canModerateResident(resident: User, currentUser: User): boolean {
  if (resident.id === currentUser.id) return false;
  if (resident.role === 'owner') return false;
  if (currentUser.role === 'owner') return true;
  if (currentUser.role === 'admin') {
    return resident.role === 'user' && resident.perumahan_id === currentUser.perumahan_id;
  }
  return false;
}

export default function KelolaScreen() {
  const { user } = useAuth();

  if (!user || !isStaffRole(user.role)) {
    return <Redirect href="/" />;
  }

  return <KelolaContent />;
}

function KelolaContent() {
  const { user, token, refreshUser } = useAuth();
  const tokenValue = token as string;
  const currentUser = user as User;
  const isOwner = currentUser.role === 'owner';

  const [tab, setTab] = useState<AdminTab>('warga');
  const [residents, setResidents] = useState<User[]>([]);
  const [perumahanList, setPerumahanList] = useState<Perumahan[]>([]);
  const [selectedPerumahanId, setSelectedPerumahanId] = useState<number | null>(null);
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [panelReload, setPanelReload] = useState(0);

  const [suspendTarget, setSuspendTarget] = useState<User | null>(null);
  const [suspendBusy, setSuspendBusy] = useState(false);
  const [suspendError, setSuspendError] = useState<string | null>(null);

  const [unsuspendTarget, setUnsuspendTarget] = useState<User | null>(null);
  const [unsuspendBusy, setUnsuspendBusy] = useState(false);
  const [unsuspendError, setUnsuspendError] = useState<string | null>(null);

  const seqRef = useRef(0);
  const loadedRef = useRef(false);
  const contentScrollRef = useRef<ScrollViewInstance>(null);

  const scrollToForm = () => {
    contentScrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const seq = ++seqRef.current;
      if (mode === 'initial') {
        loadedRef.current = false;
        setLoading(true);
      }
      if (mode === 'refresh') setRefreshing(true);
      setError(null);

      try {
        const [residentList, perumahanData] = await Promise.all([
          api.getResidents(tokenValue, {
            perumahanId: isOwner ? selectedPerumahanId : null,
          }),
          api.getAdminPerumahan(tokenValue),
        ]);
        if (seq !== seqRef.current) return;
        setResidents(residentList);
        setPerumahanList(perumahanData);
        loadedRef.current = true;
      } catch (err) {
        if (seq !== seqRef.current) return;
        if (mode !== 'silent') {
          setError(err instanceof ApiError ? err.message : 'Gagal memuat data warga.');
        }
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [tokenValue, isOwner, selectedPerumahanId],
  );

  // Muat data awal & setiap filter perumahan berubah (setState hanya setelah await).
  useEffect(() => {
    let cancelled = false;
    const seq = ++seqRef.current;

    const run = async () => {
      try {
        const [residentList, perumahanData] = await Promise.all([
          api.getResidents(tokenValue, {
            perumahanId: isOwner ? selectedPerumahanId : null,
          }),
          api.getAdminPerumahan(tokenValue),
        ]);
        if (cancelled || seq !== seqRef.current) return;
        setResidents(residentList);
        setPerumahanList(perumahanData);
        setError(null);
        loadedRef.current = true;
      } catch (err) {
        if (cancelled || seq !== seqRef.current) return;
        setError(err instanceof ApiError ? err.message : 'Gagal memuat data warga.');
      } finally {
        if (!cancelled && seq === seqRef.current) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [tokenValue, isOwner, selectedPerumahanId, retryKey]);

  useFocusEffect(
    useCallback(() => {
      void refreshUser();
      if (loadedRef.current) void load('silent');
    }, [load, refreshUser]),
  );

  const changePerumahan = (next: number | null) => {
    if (next === selectedPerumahanId) return;
    seqRef.current += 1;
    loadedRef.current = false;
    setSelectedPerumahanId(next);
    setResidents([]);
    setLoading(true);
    setRefreshing(false);
    setError(null);
    setNotice(null);
  };

  const filteredResidents = (() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return residents;
    return residents.filter((item) =>
      [item.name, item.phone, item.alamat ?? '', item.perumahan?.nama ?? '']
        .join(' ')
        .toLowerCase()
        .includes(keyword),
    );
  })();

  const mergeResident = (updated: User) => {
    setResidents((current) =>
      current.map((item) =>
        item.id === updated.id
          ? {
              ...item,
              ...updated,
              perumahan: updated.perumahan ?? item.perumahan,
              emergencies_count: updated.emergencies_count ?? item.emergencies_count,
              active_emergencies_count:
                updated.active_emergencies_count ?? item.active_emergencies_count,
              last_emergency_at: updated.last_emergency_at ?? item.last_emergency_at,
              created_at: updated.created_at ?? item.created_at,
            }
          : item,
      ),
    );
  };

  const openSuspend = (resident: User) => {
    setSuspendError(null);
    setNotice(null);
    setSuspendTarget(resident);
  };

  const closeSuspend = () => {
    if (suspendBusy) return;
    setSuspendTarget(null);
    setSuspendError(null);
  };

  const submitSuspend = async (payload: { days: number; reason: string }) => {
    if (!suspendTarget || suspendBusy) return;
    setSuspendBusy(true);
    setSuspendError(null);
    try {
      const result = await api.suspendResident(tokenValue, suspendTarget.id, payload);
      mergeResident(result.user);
      setSuspendTarget(null);
      setNotice(result.message);
      void load('silent');
    } catch (err) {
      setSuspendError(err instanceof ApiError ? err.message : 'Gagal mensuspend warga. Coba lagi.');
    } finally {
      setSuspendBusy(false);
    }
  };

  const openUnsuspend = (resident: User) => {
    setUnsuspendError(null);
    setNotice(null);
    setUnsuspendTarget(resident);
  };

  const closeUnsuspend = () => {
    if (unsuspendBusy) return;
    setUnsuspendTarget(null);
    setUnsuspendError(null);
  };

  const submitUnsuspend = async () => {
    if (!unsuspendTarget || unsuspendBusy) return;
    setUnsuspendBusy(true);
    setUnsuspendError(null);
    try {
      const result = await api.unsuspendResident(tokenValue, unsuspendTarget.id);
      mergeResident(result.user);
      setUnsuspendTarget(null);
      setNotice(result.message);
      void load('silent');
    } catch (err) {
      setUnsuspendError(
        err instanceof ApiError ? err.message : 'Gagal mencabut suspend. Coba lagi.',
      );
    } finally {
      setUnsuspendBusy(false);
    }
  };

  const renderWargaCard = (resident: User) => {
    const isSelf = resident.id === currentUser.id;
    const count = resident.emergencies_count ?? 0;
    const countTone: BadgeTone = count >= 5 ? 'danger' : count >= 3 ? 'warning' : 'neutral';
    const canModerate = canModerateResident(resident, currentUser);
    const suspended = resident.is_suspended;
    const statusText = suspended
      ? `Suspend • Sisa ${remainingDays(resident.suspended_until)} hari`
      : resident.role === 'user'
        ? 'Aktif'
        : `${roleLabel(resident.role)} • Aktif`;

    return (
      <View key={resident.id} style={styles.residentCard}>
        <View style={styles.residentTop}>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/warga/[id]', params: { id: String(resident.id) } })
            }
            style={styles.residentInfo}
            accessibilityRole="button"
            accessibilityLabel={`Lihat data warga ${resident.name}`}>
            <Text style={typography.titleMd} numberOfLines={1}>
              {resident.name}
              {isSelf ? ' (Anda)' : ''}
            </Text>
            <Text style={styles.residentAddress} numberOfLines={1}>
              {resident.alamat ?? resident.perumahan?.nama ?? '-'}
            </Text>
          </Pressable>
          <Badge
            label={`${count}x Panic`}
            tone={countTone}
            mono
            style={[
              styles.panicBadge,
              count < 3 ? { backgroundColor: colors.surfaceContainerLow } : null,
            ]}
          />
        </View>

        <View style={styles.residentBottom}>
          <Text
            style={[
              styles.residentStatus,
              {
                color: suspended
                  ? colors.primary
                  : resident.role === 'user'
                    ? colors.success
                    : colors.tertiary,
              },
            ]}
            numberOfLines={1}>
            {statusText}
          </Text>

          {canModerate ? (
            suspended ? (
              <Pressable
                onPress={() => openUnsuspend(resident)}
                style={({ pressed }) => [
                  styles.actionPillSecondary,
                  pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Cabut suspend ${resident.name}`}>
                <Text style={styles.actionPillSecondaryText}>Cabut Suspend</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => openSuspend(resident)}
                style={({ pressed }) => [
                  styles.actionPillDanger,
                  pressed ? { opacity: 0.85 } : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Suspend ${resident.name}`}>
                <Icon name="block-helper" size={15} color={colors.dangerDark} />
                <Text style={styles.actionPillDangerText}>Suspend</Text>
              </Pressable>
            )
          ) : (
            <Text style={styles.restrictedText} numberOfLines={1}>
              {isSelf
                ? 'Akun Anda'
                : resident.role === 'owner'
                  ? 'Owner'
                  : 'Tidak dapat diubah'}
            </Text>
          )}
        </View>
      </View>
    );
  };

  const perumahanName = isOwner
    ? 'Semua Perumahan'
    : (currentUser.perumahan?.nama ?? 'Perumahan Anda');

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Panel Admin"
        subtitle={isOwner ? 'Semua Perumahan • Owner' : perumahanName}
        right={
          <Pressable
            onPress={() => router.dismissTo('/')}
            style={({ pressed }) => [
              styles.modePill,
              pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke mode warga">
            <Icon name="alarm-light" size={18} color={colors.primary} />
            <Text style={styles.modePillText}>Mode Warga</Text>
          </Pressable>
        }
      />

      <View style={styles.tabWrap}>
        <SegmentedControl
          options={[
            { value: 'warga', label: 'Warga & Suspend' },
            { value: 'perumahan', label: 'Data Perumahan' },
          ]}
          value={tab}
          onChange={(next) => {
            setTab(next);
            setNotice(null);
          }}
        />
      </View>

      {tab === 'warga' ? (
        <ScrollView
          ref={contentScrollRef}
          style={styles.flex}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void load('refresh');
                setPanelReload((value) => value + 1);
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }>
          {notice ? <Banner tone="success" message={notice} /> : null}

          {error ? (
            <Banner
              tone="danger"
              message={error}
              action={
                <Button
                  title="Coba Lagi"
                  variant="secondary"
                  size="sm"
                  icon="refresh"
                  onPress={() => {
                    setLoading(true);
                    setError(null);
                    setRetryKey((value) => value + 1);
                  }}
                />
              }
            />
          ) : null}

          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="Cari nama warga atau alamat..."
          />

          {isOwner ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}>
              <FilterChip
                label="Semua Perumahan"
                active={selectedPerumahanId === null}
                onPress={() => changePerumahan(null)}
              />
              {perumahanList.map((item) => (
                <FilterChip
                  key={item.id}
                  label={item.nama}
                  active={selectedPerumahanId === item.id}
                  onPress={() => changePerumahan(item.id)}
                />
              ))}
            </ScrollView>
          ) : null}

          {loading ? (
            <LoadingView message="Memuat data warga..." />
          ) : filteredResidents.length === 0 ? (
            <EmptyState
              icon="account-group-outline"
              title={search.trim() ? 'Warga Tidak Ditemukan' : 'Belum Ada Warga'}
              message={
                search.trim()
                  ? 'Coba kata kunci lain atau hapus pencarian.'
                  : 'Belum ada warga terdaftar di perumahan ini.'
              }
            />
          ) : (
            <View style={styles.residentList}>
              {filteredResidents.map(renderWargaCard)}
            </View>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          ref={contentScrollRef}
          style={styles.flex}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void load('refresh');
                setPanelReload((value) => value + 1);
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }>
          <PerumahanPanel
            token={tokenValue}
            reloadSignal={panelReload}
            onFormFocus={scrollToForm}
            onChanged={() => {
              void load('silent');
            }}
          />
        </ScrollView>
      )}

      <ScreenFooter
        icon="shield-account"
        text={
          isOwner
            ? 'Akses Admin • Semua Perumahan'
            : `Akses Admin • ${currentUser.perumahan?.nama ?? 'Perumahan Anda'}`
        }
        right={isOwner ? 'OWNER' : 'ADMIN'}
      />

      {suspendTarget ? (
        <SuspendModal
          targetName={suspendTarget.name}
          busy={suspendBusy}
          error={suspendError}
          onClearError={() => setSuspendError(null)}
          onClose={closeSuspend}
          onSubmit={submitSuspend}
        />
      ) : null}

      {unsuspendTarget ? (
        <AppModal
          visible
          onClose={closeUnsuspend}
          dismissible={!unsuspendBusy}
          title="Cabut Suspend?"
          subtitle={`${unsuspendTarget.name} akan dapat kembali memakai tombol darurat.`}>
          {unsuspendError ? <Banner tone="danger" message={unsuspendError} /> : null}
          {unsuspendTarget.suspended_until ? (
            <Banner
              tone="info"
              message={`Suspend saat ini berlaku sampai ${formatDateTimeWib(
                unsuspendTarget.suspended_until,
              )}.`}
            />
          ) : null}
          <ModalActions>
            <Button
              title="Batal"
              variant="secondary"
              size="md"
              disabled={unsuspendBusy}
              onPress={closeUnsuspend}
              style={styles.flex}
            />
            <Button
              title="Ya, Cabut"
              variant="success"
              size="md"
              icon="lock-open-outline"
              loading={unsuspendBusy}
              onPress={() => {
                void submitUnsuspend();
              }}
              style={styles.flexPrimary}
            />
          </ModalActions>
        </AppModal>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  flexPrimary: { flex: 1.4 },

  tabWrap: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },

  modePill: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  modePillText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.primary,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 24,
    gap: 12,
  },

  chipsRow: { gap: 6, paddingRight: 8 },

  residentList: { gap: 8 },
  residentCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 8,
  },
  residentTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  residentInfo: { flex: 1, minWidth: 0 },
  residentAddress: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  panicBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexShrink: 0,
  },
  residentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  residentStatus: {
    ...typography.labelSm,
    flex: 1,
  },
  actionPillDanger: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
  },
  actionPillDangerText: {
    ...typography.labelSm,
    color: colors.dangerDark,
  },
  actionPillSecondary: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  actionPillSecondaryText: {
    ...typography.labelSm,
    color: colors.onSurface,
  },
  restrictedText: {
    ...typography.labelSm,
    color: colors.textMuted,
    flexShrink: 0,
  },
});
