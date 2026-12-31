import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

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
} from '@/components/ui';
import { colors, fonts, radius, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { api, ApiError, type User } from '@/lib/api';
import { formatPhone, roleLabel } from '@/lib/format';

type RoleTarget = { user: User; nextRole: 'admin' | 'user' };
type RoleFilter = 'all' | 'admin' | 'user';

const ROLE_FILTERS: { value: RoleFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'admin', label: 'Admin' },
  { value: 'user', label: 'Warga' },
];

export default function PeranScreen() {
  const { user } = useAuth();

  if (!user || user.role !== 'owner') {
    return <Redirect href="/" />;
  }

  return <PeranContent />;
}

function PeranContent() {
  const { token } = useAuth();
  const tokenValue = token as string;

  const [residents, setResidents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const [target, setTarget] = useState<RoleTarget | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const seqRef = useRef(0);
  const hasDataRef = useRef(false);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const seq = ++seqRef.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const list = await api.getResidents(tokenValue);
        if (seq !== seqRef.current) return;
        setResidents(list.filter((item) => item.role !== 'owner'));
        hasDataRef.current = true;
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
    [tokenValue],
  );

  useFocusEffect(
    useCallback(() => {
      void load(hasDataRef.current ? 'silent' : 'initial');
      return () => {
        seqRef.current += 1;
      };
    }, [load]),
  );

  const adminCount = residents.filter((item) => item.role === 'admin').length;

  const keyword = search.trim().toLowerCase();
  const filtered = residents.filter((item) => {
    if (roleFilter === 'admin' && item.role !== 'admin') return false;
    if (roleFilter === 'user' && item.role !== 'user') return false;
    if (!keyword) return true;
    return [item.name, item.phone, item.alamat ?? '', item.perumahan?.nama ?? '']
      .join(' ')
      .toLowerCase()
      .includes(keyword);
  });

  const openConfirm = (person: User) => {
    setModalError(null);
    setNotice(null);
    setTarget({ user: person, nextRole: person.role === 'admin' ? 'user' : 'admin' });
  };

  const closeConfirm = () => {
    if (busy) return;
    setTarget(null);
    setModalError(null);
  };

  const submitRole = async () => {
    if (!target || busy) return;
    setBusy(true);
    setModalError(null);
    try {
      const result = await api.updateUserRole(tokenValue, target.user.id, target.nextRole);
      setResidents((current) =>
        current.map((item) =>
          item.id === target.user.id
            ? {
                ...item,
                ...result.user,
                perumahan: result.user.perumahan ?? item.perumahan,
                emergencies_count: result.user.emergencies_count ?? item.emergencies_count,
              }
            : item,
        ),
      );
      setTarget(null);
      setNotice(result.message);
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : 'Gagal mengubah peran warga. Coba lagi.',
      );
    } finally {
      setBusy(false);
    }
  };

  const renderItem = ({ item }: { item: User }) => {
    const isAdmin = item.role === 'admin';
    return (
      <View style={styles.roleCard}>
        <View style={styles.roleTop}>
          <View style={styles.flex}>
            <Text style={typography.titleMd} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.phoneText} numberOfLines={1}>
              {formatPhone(item.phone)}
            </Text>
          </View>
          <Badge label={roleLabel(item.role)} tone={isAdmin ? 'info' : 'neutral'} />
        </View>

        <View style={styles.roleBottom}>
          <Text style={styles.locationText} numberOfLines={1}>
            {item.perumahan?.nama ?? 'Tanpa perumahan'}
            {item.alamat ? ` • ${item.alamat}` : ''}
          </Text>
          <Button
            title={isAdmin ? 'Cabut Admin' : 'Jadikan Admin'}
            variant={isAdmin ? 'warning' : 'primary'}
            size="sm"
            onPress={() => openConfirm(item)}
            style={styles.roleButton}
          />
        </View>
      </View>
    );
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Panel Owner"
        subtitle="Kelola Hak Akses Admin"
        right={
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{adminCount} Admin</Text>
          </View>
        }
      />

      <View style={styles.quickRow}>
        <Pressable
          onPress={() => router.dismissTo('/')}
          style={({ pressed }) => [
            styles.quickCard,
            pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Buka fitur warga">
          <View style={[styles.quickIcon, { backgroundColor: colors.dangerSoft }]}>
            <Icon name="alarm-light" size={20} color={colors.primary} />
          </View>
          <Text style={styles.quickLabel} numberOfLines={1}>
            Fitur Warga
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/kelola')}
          style={({ pressed }) => [
            styles.quickCard,
            pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Buka Panel Admin">
          <View style={[styles.quickIcon, { backgroundColor: colors.surfaceContainerHigh }]}>
            <Icon name="shield-account" size={20} color={colors.tertiary} />
          </View>
          <Text style={styles.quickLabel} numberOfLines={1}>
            Panel Admin
          </Text>
        </Pressable>
      </View>

      <View style={styles.controls}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Cari nama warga atau alamat..."
        />
        <View style={styles.filters}>
          {ROLE_FILTERS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              active={roleFilter === option.value}
              onPress={() => setRoleFilter(option.value)}
            />
          ))}
        </View>
      </View>

      <FlatList
        style={styles.flex}
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          filtered.length === 0 ? styles.listContentEmpty : null,
        ]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void load('refresh');
            }}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          error || notice ? (
            <View style={styles.listHeader}>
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
                        void load('initial');
                      }}
                    />
                  }
                />
              ) : null}
              {notice ? <Banner tone="success" message={notice} /> : null}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <LoadingView message="Memuat data warga..." />
          ) : error ? undefined : (
            <EmptyState
              icon="account-group-outline"
              title={keyword ? 'Warga Tidak Ditemukan' : 'Belum Ada Warga'}
              message={
                keyword || roleFilter !== 'all'
                  ? 'Coba kata kunci lain atau ubah filter peran.'
                  : 'Belum ada warga yang dapat diatur perannya.'
              }
            />
          )
        }
      />

      <ScreenFooter
        icon="shield-check"
        text="Akses Owner • Semua Perumahan"
        right="FULL AKSES"
      />

      <AppModal
        visible={target !== null}
        onClose={closeConfirm}
        dismissible={!busy}
        title="Apakah Anda yakin?"
        subtitle={
          target
            ? target.nextRole === 'admin'
              ? `${target.user.name} akan menjadi Admin dan dapat mensuspend warga serta mengelola data perumahan.`
              : `${target.user.name} akan kembali menjadi Warga biasa dan kehilangan akses Panel Admin.`
            : undefined
        }>
        {modalError ? <Banner tone="danger" message={modalError} /> : null}
        {target ? (
          <View style={styles.confirmSummary}>
            <View
              style={[
                styles.confirmIcon,
                {
                  backgroundColor:
                    target.nextRole === 'admin' ? colors.successSoft : colors.warningSoft,
                },
              ]}>
              <Icon
                name={target.nextRole === 'admin' ? 'shield-account' : 'shield-remove'}
                size={20}
                color={target.nextRole === 'admin' ? colors.successDark : colors.warningDark}
              />
            </View>
            <View style={styles.flex}>
              <Text style={typography.titleMd} numberOfLines={1}>
                {target.user.name}
              </Text>
              <Text style={styles.confirmSummarySub} numberOfLines={1}>
                {roleLabel(target.user.role)} → {roleLabel(target.nextRole)}
              </Text>
            </View>
          </View>
        ) : null}
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={busy}
            onPress={closeConfirm}
            style={styles.flex}
          />
          <Button
            title="Ya, Yakin"
            size="md"
            loading={busy}
            onPress={() => {
              void submitRole();
            }}
            style={styles.flexPrimary}
          />
        </ModalActions>
      </AppModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  flexPrimary: { flex: 1.4 },

  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  countPillText: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 16,
    color: colors.tertiary,
  },

  quickRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  quickCard: {
    flex: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    ...typography.labelLg,
    flexShrink: 1,
  },

  controls: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    gap: 8,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },

  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 20,
  },
  listContentEmpty: { flexGrow: 1, justifyContent: 'center' },
  listHeader: { gap: 8, paddingBottom: 10 },
  separator: { height: 8 },

  roleCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 8,
  },
  roleTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  phoneText: {
    ...typography.monoMd,
    color: colors.onSurfaceVariant,
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
  },
  roleBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  locationText: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  roleButton: {
    flexShrink: 0,
  },

  confirmSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLow,
  },
  confirmIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmSummarySub: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    marginTop: 1,
  },
});
