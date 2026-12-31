import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  FilterChip,
  Icon,
  LoadingView,
  Screen,
  ScreenFooter,
  ScreenHeader,
  SearchField,
} from '@/components/ui';
import { colors, radius, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import {
  api,
  ApiError,
  type Emergency,
  type EmergencyListResponse,
  type HistoryScope,
} from '@/lib/api';
import { formatDayHeading, formatTimeWib, wibDayKey } from '@/lib/format';

const PAGE_SIZE = 15;

type HistoryRow =
  | { type: 'header'; key: string; label: string; count: number }
  | { type: 'item'; key: string; item: Emergency };

const SCOPE_OPTIONS: { value: HistoryScope; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'mine', label: 'Panic Saya' },
  { value: 'others', label: 'Warga Sekitar' },
];

export default function HistoryScreen() {
  const { user, token } = useAuth();

  const [scope, setScope] = useState<HistoryScope>('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<Emergency[]>([]);
  const [meta, setMeta] = useState<EmergencyListResponse['meta'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const requestSeq = useRef(0);
  const loadedOnceRef = useRef(false);

  // Muat halaman pertama setiap kali filter scope berubah / percobaan ulang.
  // Semua setState terjadi setelah await agar tidak memicu render berantai.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const seq = ++requestSeq.current;

    const run = async () => {
      try {
        const result = await api.getEmergencies(token, {
          scope,
          page: 1,
          perPage: PAGE_SIZE,
        });
        if (cancelled || seq !== requestSeq.current) return;
        setItems(result.data);
        setMeta(result.meta);
        setError(null);
        setMoreError(null);
        loadedOnceRef.current = true;
      } catch (err) {
        if (cancelled || seq !== requestSeq.current) return;
        setError(err instanceof ApiError ? err.message : 'Gagal memuat riwayat panggilan.');
      } finally {
        if (!cancelled && seq === requestSeq.current) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [scope, token, retryKey]);

  const loadFirst = useCallback(
    async (targetScope: HistoryScope, mode: 'initial' | 'refresh' | 'silent') => {
      if (!token) return;
      const seq = ++requestSeq.current;

      if (mode === 'initial') {
        loadedOnceRef.current = false;
        setLoading(true);
        setItems([]);
        setMeta(null);
        setLoadingMore(false);
      } else if (mode === 'refresh') {
        setRefreshing(true);
      }
      setError(null);
      setMoreError(null);

      try {
        const result = await api.getEmergencies(token, {
          scope: targetScope,
          page: 1,
          perPage: PAGE_SIZE,
        });
        if (seq !== requestSeq.current) return;
        setItems(result.data);
        setMeta(result.meta);
        loadedOnceRef.current = true;
      } catch (err) {
        if (seq !== requestSeq.current) return;
        if (mode !== 'silent') {
          setError(err instanceof ApiError ? err.message : 'Gagal memuat riwayat panggilan.');
        }
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [token],
  );

  // Segarkan diam-diam setiap kali layar dibuka kembali.
  useFocusEffect(
    useCallback(() => {
      if (loadedOnceRef.current) {
        void loadFirst(scope, 'silent');
      }
    }, [loadFirst, scope]),
  );

  const changeScope = (next: HistoryScope) => {
    if (next === scope) return;
    // Batalkan permintaan yang sedang berjalan, lalu tampilkan status muat untuk filter baru.
    requestSeq.current += 1;
    loadedOnceRef.current = false;
    setScope(next);
    setItems([]);
    setMeta(null);
    setLoading(true);
    setRefreshing(false);
    setLoadingMore(false);
    setError(null);
    setMoreError(null);
  };

  const loadMore = async () => {
    if (!token || !meta || !meta.has_more || loadingMore || loading) return;
    const seq = requestSeq.current;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const result = await api.getEmergencies(token, {
        scope,
        page: meta.current_page + 1,
        perPage: PAGE_SIZE,
      });
      if (seq !== requestSeq.current) return;
      setItems((current) => {
        const existing = new Set(current.map((item) => item.id));
        return [...current, ...result.data.filter((item) => !existing.has(item.id))];
      });
      setMeta(result.meta);
      loadedOnceRef.current = true;
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setMoreError(
        err instanceof ApiError ? err.message : 'Gagal memuat riwayat berikutnya. Coba lagi.',
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) => {
      const haystack = [
        item.message,
        item.user?.name,
        item.user?.alamat,
        item.perumahan?.nama,
        item.is_mine ? `anda ${user?.name ?? ''}` : '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [items, search, user?.name]);

  // Kelompokkan riwayat per hari (WIB): "Hari Ini", "Kemarin", "29 Desember", dst.
  const rows = useMemo<HistoryRow[]>(() => {
    const result: HistoryRow[] = [];
    let currentDay: string | null = null;
    let headerIndex = -1;

    for (const item of filteredItems) {
      const dayKey = wibDayKey(item.triggered_at);
      if (dayKey !== currentDay) {
        currentDay = dayKey;
        headerIndex = result.length;
        result.push({
          type: 'header',
          key: `header-${dayKey}`,
          label: formatDayHeading(item.triggered_at),
          count: 1,
        });
      } else if (headerIndex >= 0) {
        const header = result[headerIndex];
        if (header.type === 'header') {
          result[headerIndex] = { ...header, count: header.count + 1 };
        }
      }
      result.push({ type: 'item', key: `item-${item.id}`, item });
    }

    return result;
  }, [filteredItems]);

  const renderItem = ({ item: row, index }: { item: HistoryRow; index: number }) => {
    if (row.type === 'header') {
      return (
        <View style={[styles.dayHeader, index > 0 ? styles.dayHeaderSpaced : null]}>
          <View style={styles.dayHeaderLeft}>
            <View style={styles.dayIcon}>
              <Icon name="calendar-outline" size={15} color={colors.primary} />
            </View>
            <Text style={styles.dayTitle}>{row.label}</Text>
          </View>
          <Text style={styles.dayCount}>{row.count} panggilan</Text>
        </View>
      );
    }

    const item = row.item;
    const personName = item.is_mine ? 'Anda' : (item.user?.name ?? 'Warga');
    const iconName = item.is_mine ? 'alarm-light' : item.is_active ? 'bullhorn' : 'bell-ring';
    const iconBg = item.is_mine
      ? colors.dangerSoft
      : item.is_active
        ? colors.warningSoft
        : colors.surfaceContainerHigh;
    const iconColor = item.is_mine
      ? colors.primary
      : item.is_active
        ? colors.warningDark
        : colors.onSurface;

    return (
      <Card
        onPress={() => router.push({ pathname: '/emergency/[id]', params: { id: String(item.id) } })}
        accessibilityLabel={`Buka detail panggilan darurat dari ${personName}`}
        style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.cardNameRow}>
            <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
              <Icon name={iconName} size={18} color={iconColor} />
            </View>
            <Text style={styles.personName} numberOfLines={1}>
              {personName}
            </Text>
          </View>
          <Badge
            label={item.is_active ? 'SIAGA AKTIF' : 'Aman Terkendali'}
            tone={item.is_active ? 'danger' : 'success'}
          />
        </View>

        <Text style={styles.message} numberOfLines={3}>
          {item.message}
        </Text>

        <View style={styles.metaRow}>
          <Text style={styles.metaLeft} numberOfLines={1}>
            {item.user?.alamat ?? item.perumahan?.nama ?? '-'}
            {item.is_mine ? ' • Panic Saya' : ''}
          </Text>
          <Text style={styles.metaTime}>{formatTimeWib(item.triggered_at)}</Text>
        </View>
      </Card>
    );
  };

  const listEmpty = () => {
    if (loading) return <LoadingView message="Memuat riwayat..." />;
    if (error) {
      return (
        <View style={styles.errorBox}>
          <Banner tone="danger" message={error} />
          <Button
            title="Coba Lagi"
            variant="outline"
            icon="refresh"
            onPress={() => {
              setLoading(true);
              setError(null);
              setRetryKey((value) => value + 1);
            }}
          />
        </View>
      );
    }
    if (search.trim() && items.length > 0) {
      return (
        <EmptyState
          icon="history"
          title="Belum ada riwayat cocok"
          message="Coba ubah kata kunci atau pilih filter lain."
        />
      );
    }
    return (
      <EmptyState
        icon="history"
        title="Belum Ada Riwayat"
        message={
          scope === 'mine'
            ? 'Anda belum pernah menekan tombol darurat.'
            : scope === 'others'
              ? 'Belum ada panggilan darurat dari warga lain.'
              : 'Belum ada panggilan darurat di perumahan Anda.'
        }
      />
    );
  };

  const listFooter = () => {
    if (loading || items.length === 0 || filteredItems.length === 0) return undefined;
    if (loadingMore) {
      return (
        <View style={styles.listFooter}>
          <LoadingView message="Memuat riwayat berikutnya..." />
        </View>
      );
    }
    if (moreError) {
      return (
        <View style={styles.listFooter}>
          <Banner tone="danger" message={moreError} />
          <Button
            title="Coba Lagi"
            variant="outline"
            icon="refresh"
            onPress={() => {
              void loadMore();
            }}
          />
        </View>
      );
    }
    if (meta?.has_more) {
      return (
        <View style={styles.listFooter}>
          <Button
            title="Muat Lebih Banyak"
            variant="outline"
            size="md"
            icon="chevron-down"
            onPress={() => {
              void loadMore();
            }}
          />
        </View>
      );
    }
    return (
      <View style={styles.listFooter}>
        <Text style={styles.listFooterText}>
          Menampilkan semua {meta?.total ?? items.length} panggilan darurat.
        </Text>
      </View>
    );
  };

  const perumahanName = user?.perumahan?.nama ?? 'Perumahan Anda';
  const locationText = user?.alamat
    ? `${user.alamat}${user.perumahan?.nama ? `, ${user.perumahan.nama}` : ''}`
    : perumahanName;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Riwayat Siaga"
        subtitle={perumahanName}
        right={
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>{meta?.total ?? items.length} Aksi</Text>
          </View>
        }
      />

      <View style={styles.controls}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Cari pesan, nama warga, atau alamat..."
        />
        <View style={styles.filters}>
          {SCOPE_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              active={scope === option.value}
              onPress={() => changeScope(option.value)}
            />
          ))}
        </View>
      </View>

      {error && items.length > 0 ? (
        <View style={styles.inlineError}>
          <Banner tone="warning" message={error} />
        </View>
      ) : null}

      <FlatList
        style={styles.flex}
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          rows.length === 0 ? styles.listContentEmpty : null,
        ]}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void loadFirst(scope, 'refresh');
            }}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      />

      <ScreenFooter text={locationText} right="GPS AKTIF" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  countPillText: {
    ...typography.monoMd,
    color: colors.onSurfaceVariant,
  },
  controls: {
    paddingHorizontal: 20,
    gap: 8,
    paddingBottom: 12,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  inlineError: { paddingHorizontal: 20, paddingBottom: 8 },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 20,
  },
  listContentEmpty: { flexGrow: 1, justifyContent: 'center' },
  errorBox: { gap: 12, paddingVertical: 12 },

  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 8,
  },
  dayHeaderSpaced: { paddingTop: 12 },
  dayHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  dayIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTitle: {
    ...typography.titleMd,
    color: colors.onSurface,
    flexShrink: 1,
  },
  dayCount: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    flexShrink: 0,
  },

  card: { gap: 8, padding: 16, marginBottom: 8 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personName: {
    ...typography.titleMd,
    flexShrink: 1,
  },
  message: {
    ...typography.bodyMd,
    color: colors.onSurface,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  metaLeft: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  metaTime: {
    ...typography.monoMd,
    color: colors.onSurfaceVariant,
  },

  listFooter: { paddingTop: 16, gap: 10 },
  listFooterText: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
});
