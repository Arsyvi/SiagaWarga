import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ResidentForm, type ResidentFormValues } from '@/components/resident-form';
import { SuspendModal } from '@/components/suspend-modal';
import {
  AppModal,
  Avatar,
  Badge,
  Banner,
  Button,
  Icon,
  InfoRow,
  LoadingView,
  ModalActions,
  Screen,
  ScreenHeader,
  SectionTitle,
  StatTile,
} from '@/components/ui';
import { colors, fonts, radius, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { api, ApiError, type User } from '@/lib/api';
import {
  formatDateLong,
  formatDateTimeWib,
  formatPhone,
  isStaffRole,
  roleLabel,
  timeAgo,
} from '@/lib/format';

export default function WargaScreen() {
  const { user } = useAuth();

  if (!user || !isStaffRole(user.role)) {
    return <Redirect href="/" />;
  }

  return <WargaContent />;
}

function WargaContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const residentId = Number(id);
  const validId = Number.isInteger(residentId) && residentId > 0;

  const { user, token } = useAuth();
  const tokenValue = token as string;
  const currentUser = user as User;
  const isOwner = currentUser.role === 'owner';

  const [resident, setResident] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [suspendVisible, setSuspendVisible] = useState(false);
  const [suspendError, setSuspendError] = useState<string | null>(null);

  const [unsuspendVisible, setUnsuspendVisible] = useState(false);
  const [unsuspendError, setUnsuspendError] = useState<string | null>(null);

  const [editVisible, setEditVisible] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [roleTarget, setRoleTarget] = useState<'admin' | 'user' | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const seqRef = useRef(0);
  const hasDataRef = useRef(false);

  const load = useCallback(
    async (silent: boolean) => {
      if (!validId) {
        setLoading(false);
        setLoadError('Data warga tidak ditemukan.');
        return;
      }
      const seq = ++seqRef.current;
      try {
        const list = await api.getResidents(tokenValue);
        if (seq !== seqRef.current) return;
        const found = list.find((item) => item.id === residentId) ?? null;
        if (found) {
          setResident(found);
          hasDataRef.current = true;
          setLoadError(null);
        } else if (!silent || !hasDataRef.current) {
          setResident(null);
          setLoadError('Warga tidak ditemukan atau berada di luar wewenang Anda.');
        }
      } catch (err) {
        if (seq !== seqRef.current) return;
        if (!silent) {
          setLoadError(err instanceof ApiError ? err.message : 'Gagal memuat data warga.');
        }
      } finally {
        if (seq === seqRef.current) setLoading(false);
      }
    },
    [tokenValue, residentId, validId],
  );

  useFocusEffect(
    useCallback(() => {
      void load(hasDataRef.current);
      return () => {
        seqRef.current += 1;
      };
    }, [load]),
  );

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/kelola');
  };

  const mergeResident = (updated: User) => {
    setResident((prev) =>
      prev
        ? {
            ...prev,
            ...updated,
            perumahan: updated.perumahan ?? prev.perumahan,
            emergencies_count: updated.emergencies_count ?? prev.emergencies_count,
            active_emergencies_count:
              updated.active_emergencies_count ?? prev.active_emergencies_count,
            last_emergency_at: updated.last_emergency_at ?? prev.last_emergency_at,
            created_at: updated.created_at ?? prev.created_at,
          }
        : updated,
    );
  };

  const openSuspend = () => {
    setSuspendError(null);
    setNotice(null);
    setSuspendVisible(true);
  };

  const closeSuspend = () => {
    if (busy) return;
    setSuspendVisible(false);
    setSuspendError(null);
  };

  const submitSuspend = async (payload: { days: number; reason: string }) => {
    if (!resident || busy) return;
    setBusy(true);
    setSuspendError(null);
    try {
      const result = await api.suspendResident(tokenValue, resident.id, payload);
      mergeResident(result.user);
      setSuspendVisible(false);
      setNotice(result.message);
    } catch (err) {
      setSuspendError(err instanceof ApiError ? err.message : 'Gagal mensuspend warga. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const openUnsuspend = () => {
    setUnsuspendError(null);
    setNotice(null);
    setUnsuspendVisible(true);
  };

  const closeUnsuspend = () => {
    if (busy) return;
    setUnsuspendVisible(false);
    setUnsuspendError(null);
  };

  const submitUnsuspend = async () => {
    if (!resident || busy) return;
    setBusy(true);
    setUnsuspendError(null);
    try {
      const result = await api.unsuspendResident(tokenValue, resident.id);
      mergeResident(result.user);
      setUnsuspendVisible(false);
      setNotice(result.message);
    } catch (err) {
      setUnsuspendError(
        err instanceof ApiError ? err.message : 'Gagal mencabut suspend. Coba lagi.',
      );
    } finally {
      setBusy(false);
    }
  };

  const openEdit = () => {
    setEditError(null);
    setNotice(null);
    setEditVisible(true);
  };

  const closeEdit = () => {
    if (busy) return;
    setEditVisible(false);
    setEditError(null);
  };

  const submitEditResident = async (values: ResidentFormValues): Promise<boolean> => {
    if (!resident || busy) return false;
    setBusy(true);
    setEditError(null);
    try {
      const result = await api.updateResident(tokenValue, resident.id, {
        name: values.name,
        nik: values.nik,
        phone: values.phone,
        email: values.email,
        alamat: values.alamat,
      });
      mergeResident(result.user);
      setEditVisible(false);
      setNotice(result.message);
      return true;
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : 'Gagal menyimpan data warga. Coba lagi.',
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openDelete = () => {
    setDeleteError(null);
    setNotice(null);
    setDeleteVisible(true);
  };

  const closeDelete = () => {
    if (busy) return;
    setDeleteVisible(false);
    setDeleteError(null);
  };

  const submitDelete = async () => {
    if (!resident || busy) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await api.deleteResident(tokenValue, resident.id);
      setDeleteVisible(false);
      goBack();
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : 'Gagal menghapus data warga. Coba lagi.',
      );
    } finally {
      setBusy(false);
    }
  };

  const closeRole = () => {
    if (busy) return;
    setRoleTarget(null);
    setRoleError(null);
  };

  const submitRole = async () => {
    if (!resident || !roleTarget || busy) return;
    setBusy(true);
    setRoleError(null);
    try {
      const result = await api.updateUserRole(tokenValue, resident.id, roleTarget);
      mergeResident(result.user);
      setRoleTarget(null);
      setNotice(result.message);
    } catch (err) {
      setRoleError(
        err instanceof ApiError ? err.message : 'Gagal mengubah peran warga. Coba lagi.',
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Data Warga" onBack={goBack} />
        <LoadingView message="Memuat data warga..." />
      </Screen>
    );
  }

  if (!resident) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Data Warga" onBack={goBack} />
        <View style={styles.centerContent}>
          <Banner
            tone="danger"
            title="Tidak Dapat Memuat Data"
            message={loadError ?? 'Warga tidak ditemukan.'}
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
      </Screen>
    );
  }

  const isSelf = resident.id === currentUser.id;

  let restriction: string | null = null;
  if (resident.role === 'owner') {
    restriction = 'Data Owner tidak dapat diubah dan perannya tidak dapat diganti.';
  } else if (isSelf) {
    restriction =
      'Anda tidak dapat mengubah data, mensuspend, menghapus, atau mengubah peran akun sendiri.';
  } else if (!isOwner && resident.role !== 'user') {
    restriction = 'Ketua RT hanya dapat mengubah, mensuspend, dan menghapus warga biasa.';
  }

  const canModerate = restriction === null;
  const canChangeRole = isOwner && !isSelf && resident.role !== 'owner';
  const totalCalls = resident.emergencies_count ?? 0;
  const activeCalls = resident.active_emergencies_count ?? 0;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Data Warga"
        subtitle={resident.perumahan?.nama ?? 'Data & tindakan pengurus'}
        onBack={goBack}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {notice ? <Banner tone="success" message={notice} /> : null}

        {/* Profil warga */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <Avatar
              name={resident.name}
              size={60}
              tone={resident.is_suspended ? 'danger' : 'primary'}
            />
            <View style={styles.flex}>
              <Text style={typography.headlineMd} numberOfLines={1}>
                {resident.name}
              </Text>
              <View style={styles.badgeRow}>
                <Badge
                  label={roleLabel(resident.role)}
                  tone={
                    resident.role === 'owner'
                      ? 'warning'
                      : resident.role === 'admin'
                        ? 'info'
                        : 'neutral'
                  }
                  icon={isStaffRole(resident.role) ? 'shield-account' : undefined}
                />
                {resident.is_suspended ? (
                  <Badge label="Disuspend" tone="danger" dot={colors.danger} />
                ) : (
                  <Badge label="Aktif" tone="success" dot={colors.success} />
                )}
              </View>
            </View>
          </View>

          <View style={styles.infoList}>
            <InfoRow
              icon="card-account-details-outline"
              label="NIK"
              value={resident.nik || '-'}
              mono
            />
            <InfoRow icon="email-outline" label="Email" value={resident.email || '-'} />
            <InfoRow
              icon="cellphone"
              label="Nomor HP"
              value={formatPhone(resident.phone)}
              mono
            />
            <InfoRow
              icon="home-city-outline"
              label="Perumahan"
              value={resident.perumahan?.nama ?? '-'}
            />
            <InfoRow
              icon="map-marker-outline"
              label="Alamat Rumah"
              value={resident.alamat || '-'}
            />
          </View>
        </View>

        {resident.is_suspended ? (
          <Banner
            tone="danger"
            icon="lock-outline"
            title="Sedang Disuspend"
            message={`Tidak dapat memakai tombol darurat sampai ${formatDateTimeWib(
              resident.suspended_until,
            )}.${
              resident.suspension_reason ? ` Alasan: ${resident.suspension_reason}` : ''
            }`}
          />
        ) : null}

        {/* Statistik pemakaian panic button */}
        <View style={styles.section}>
          <SectionTitle
            title="Penggunaan Tombol Darurat"
            subtitle="Jumlah panggilan darurat yang pernah dikirim warga ini."
          />
          <View style={styles.statsRow}>
            <StatTile value={totalCalls} label="Total Panggilan" tone="primary" />
            <StatTile
              value={activeCalls}
              label="Sedang Aktif"
              tone={activeCalls > 0 ? 'danger' : 'neutral'}
            />
          </View>
          <View style={styles.metaCard}>
            <InfoRow
              icon="clock-outline"
              label="Terakhir memakai tombol darurat"
              value={
                resident.last_emergency_at
                  ? `${formatDateTimeWib(resident.last_emergency_at)} (${timeAgo(
                      resident.last_emergency_at,
                    )})`
                  : 'Belum pernah'
              }
            />
            <InfoRow
              icon="calendar-outline"
              label="Terdaftar sejak"
              value={formatDateLong(resident.created_at)}
            />
          </View>
        </View>

        {/* Tindakan pengurus */}
        <View style={styles.section}>
          <SectionTitle
            title="Tindakan Pengurus"
            subtitle="Perbarui data warga, suspend agar tombol darurat terkunci sementara, atau hapus data warga."
          />

          {canModerate ? (
            <>
              <Button
                title="Edit Data Warga"
                variant="secondary"
                size="lg"
                icon="account-edit-outline"
                onPress={openEdit}
                testID="edit-resident-button"
              />
              {resident.is_suspended ? (
                <Button
                  title="Cabut Suspend"
                  variant="success"
                  size="lg"
                  icon="lock-open-outline"
                  onPress={openUnsuspend}
                />
              ) : (
                <Button
                  title="Suspend Warga"
                  variant="danger"
                  size="lg"
                  icon="block-helper"
                  onPress={openSuspend}
                />
              )}
              <Button
                title="Hapus Data Warga"
                variant="dangerOutline"
                size="lg"
                icon="trash-can-outline"
                onPress={openDelete}
                testID="delete-resident-button"
              />
            </>
          ) : (
            <View style={styles.noteCard}>
              <Icon name="information-outline" size={20} color={colors.onSurfaceVariant} />
              <Text style={styles.noteText}>{restriction}</Text>
            </View>
          )}

          {isOwner && canChangeRole ? (
            <View style={styles.roleCard}>
              <Text style={styles.cardLabel}>
                PERAN SAAT INI: {roleLabel(resident.role).toUpperCase()}
              </Text>
              <Text style={styles.roleDescription}>
                {resident.role === 'admin'
                  ? 'Cabut peran Ketua RT agar warga ini kembali menjadi Warga biasa.'
                  : 'Jadikan warga ini Ketua RT agar dapat mengelola data warga serta mensuspend warga.'}
              </Text>
              {resident.role === 'admin' ? (
                <Button
                  title="Cabut Peran Ketua RT"
                  variant="warning"
                  size="md"
                  icon="shield-remove"
                  onPress={() => {
                    setRoleError(null);
                    setNotice(null);
                    setRoleTarget('user');
                  }}
                />
              ) : (
                <Button
                  title="Jadikan Ketua RT"
                  variant="primary"
                  size="md"
                  icon="shield-account"
                  onPress={() => {
                    setRoleError(null);
                    setNotice(null);
                    setRoleTarget('admin');
                  }}
                />
              )}
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Modal edit data warga */}
      <AppModal
        visible={editVisible}
        onClose={closeEdit}
        dismissible={!busy}
        title="Edit Data Warga"
        subtitle="Perbarui data warga. Perubahan langsung tersimpan di data perumahan.">
        {editVisible && resident ? (
          <ResidentForm
            mode="edit"
            initialValues={{
              name: resident.name,
              nik: resident.nik ?? '',
              phone: resident.phone ?? '',
              email: resident.email ?? '',
              alamat: resident.alamat ?? '',
            }}
            busy={busy}
            error={editError}
            onClearError={() => setEditError(null)}
            onSubmit={submitEditResident}
            onCancel={closeEdit}
            submitLabel="Simpan Perubahan"
          />
        ) : null}
      </AppModal>

      {suspendVisible ? (
        <SuspendModal
          targetName={resident.name}
          busy={busy}
          error={suspendError}
          onClearError={() => setSuspendError(null)}
          onClose={closeSuspend}
          onSubmit={submitSuspend}
        />
      ) : null}

      {/* Modal cabut suspend */}
      <AppModal
        visible={unsuspendVisible}
        onClose={closeUnsuspend}
        dismissible={!busy}
        title="Cabut Suspend?"
        subtitle={`${resident.name} akan dapat kembali memakai tombol darurat.`}>
        {unsuspendError ? <Banner tone="danger" message={unsuspendError} /> : null}
        {resident.suspended_until ? (
          <Banner
            tone="info"
            message={`Suspend saat ini berlaku sampai ${formatDateTimeWib(
              resident.suspended_until,
            )}.`}
          />
        ) : null}
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={busy}
            onPress={closeUnsuspend}
            style={styles.flex}
          />
          <Button
            title="Ya, Cabut"
            variant="success"
            size="md"
            icon="lock-open-outline"
            loading={busy}
            onPress={() => {
              void submitUnsuspend();
            }}
            style={styles.flexPrimary}
          />
        </ModalActions>
      </AppModal>

      {/* Modal hapus data warga */}
      <AppModal
        visible={deleteVisible}
        onClose={closeDelete}
        dismissible={!busy}
        title="Hapus Data Warga?"
        subtitle={`${resident.name} akan dihapus permanen beserta riwayat panggilan daruratnya. Tindakan ini tidak dapat dibatalkan.`}>
        {deleteError ? <Banner tone="danger" message={deleteError} /> : null}
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={busy}
            onPress={closeDelete}
            style={styles.flex}
          />
          <Button
            title="Ya, Hapus"
            variant="danger"
            size="md"
            icon="trash-can-outline"
            loading={busy}
            onPress={() => {
              void submitDelete();
            }}
            style={styles.flexPrimary}
          />
        </ModalActions>
      </AppModal>

      {/* Modal ubah peran (khusus Owner) */}
      <AppModal
        visible={roleTarget !== null}
        onClose={closeRole}
        dismissible={!busy}
        title="Apakah Anda yakin?"
        subtitle={
          roleTarget === 'admin'
            ? `${resident.name} akan menjadi Ketua RT dan dapat mengelola data warga serta mensuspend warga.`
            : `${resident.name} akan kembali menjadi Warga biasa dan kehilangan akses Panel Ketua RT.`
        }>
        {roleError ? <Banner tone="danger" message={roleError} /> : null}
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={busy}
            onPress={closeRole}
            style={styles.flex}
          />
          <Button
            title="Ya, Yakin"
            variant={roleTarget === 'admin' ? 'primary' : 'warning'}
            size="md"
            icon={roleTarget === 'admin' ? 'shield-account' : 'shield-remove'}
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
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 32,
    gap: 16,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },

  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 12,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  infoList: {
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },

  section: { gap: 10 },
  statsRow: { flexDirection: 'row', gap: 8 },
  metaCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 12,
  },

  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 14,
  },
  noteText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    flex: 1,
  },

  roleCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 10,
  },
  cardLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.onSurfaceVariant,
  },
  roleDescription: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
  },
});
