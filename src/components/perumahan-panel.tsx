import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppModal,
  Banner,
  Button,
  EmptyState,
  IconButton,
  LoadingView,
  ModalActions,
  TextField,
} from '@/components/ui';
import { colors, radius, typography } from '@/constants/theme';
import { api, ApiError, type Perumahan } from '@/lib/api';

/**
 * Panel "Data Perumahan" sesuai desain Stitch Panel Admin:
 * formulir tambah/ubah inline di atas, lalu daftar kartu perumahan dengan tombol ubah & hapus.
 * Dipakai sebagai tab di Panel Admin dan sebagai layar mandiri /perumahan.
 */
export function PerumahanPanel({
  token,
  reloadSignal = 0,
  onChanged,
  onFormFocus,
}: {
  token: string;
  reloadSignal?: number;
  onChanged?: () => void;
  /** Dipanggil saat pengguna mulai mengubah data agar formulir di atas digulir ke layar. */
  onFormFocus?: () => void;
}) {
  const [list, setList] = useState<Perumahan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [localKey, setLocalKey] = useState(0);

  const [editing, setEditing] = useState<Perumahan | null>(null);
  const [nama, setNama] = useState('');
  const [alamat, setAlamat] = useState('');
  const [kota, setKota] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Perumahan | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const seqRef = useRef(0);
  const loadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const seq = ++seqRef.current;

    const run = async () => {
      try {
        const data = await api.getAdminPerumahan(token);
        if (cancelled || seq !== seqRef.current) return;
        setList(data);
        setError(null);
        loadedRef.current = true;
      } catch (err) {
        if (cancelled || seq !== seqRef.current) return;
        setError(err instanceof ApiError ? err.message : 'Gagal memuat data perumahan.');
      } finally {
        if (!cancelled && seq === seqRef.current) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [token, reloadSignal, localKey]);

  const resetForm = () => {
    setEditing(null);
    setNama('');
    setAlamat('');
    setKota('');
    setFormError(null);
  };

  const openEdit = (item: Perumahan) => {
    setEditing(item);
    setNama(item.nama);
    setAlamat(item.alamat);
    setKota(item.kota);
    setFormError(null);
    setNotice(null);
    onFormFocus?.();
  };

  const cancelEdit = () => {
    if (saving) return;
    resetForm();
  };

  const save = async () => {
    if (saving) return;
    const trimmedNama = nama.trim();
    const trimmedAlamat = alamat.trim();
    const trimmedKota = kota.trim();

    if (!trimmedNama) {
      setFormError('Nama perumahan wajib diisi.');
      return;
    }
    if (!trimmedAlamat) {
      setFormError('Alamat perumahan wajib diisi.');
      return;
    }
    if (!trimmedKota) {
      setFormError('Kota wajib diisi.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = { nama: trimmedNama, alamat: trimmedAlamat, kota: trimmedKota };
      if (editing) {
        await api.updatePerumahan(token, editing.id, payload);
        setNotice(`${payload.nama} berhasil diperbarui.`);
      } else {
        await api.createPerumahan(token, payload);
        setNotice(`${payload.nama} berhasil ditambahkan.`);
      }
      resetForm();
      setLocalKey((value) => value + 1);
      onChanged?.();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Gagal menyimpan data perumahan.');
    } finally {
      setSaving(false);
    }
  };

  const openDelete = (item: Perumahan) => {
    setDeleting(item);
    setDeleteError(null);
    setNotice(null);
  };

  const closeDelete = () => {
    if (deleteBusy) return;
    setDeleting(null);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const result = await api.deletePerumahan(token, deleting.id);
      if (editing?.id === deleting.id) resetForm();
      setDeleting(null);
      setNotice(result.message || 'Perumahan berhasil dihapus.');
      setLocalKey((value) => value + 1);
      onChanged?.();
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Gagal menghapus perumahan.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const retry = () => {
    if (!loadedRef.current) setLoading(true);
    setError(null);
    setLocalKey((value) => value + 1);
  };

  return (
    <View style={styles.root}>
      {notice ? <Banner tone="success" message={notice} /> : null}

      {error ? (
        <Banner
          tone="danger"
          message={error}
          action={
            <Button title="Coba Lagi" variant="secondary" size="sm" icon="refresh" onPress={retry} />
          }
        />
      ) : null}

      {/* Formulir tambah / ubah perumahan (inline sesuai desain) */}
      <View style={styles.formCard}>
        <Text style={typography.titleMd}>
          {editing ? 'Ubah Data Perumahan' : 'Tambah Data Perumahan'}
        </Text>

        {formError ? <Banner tone="danger" message={formError} /> : null}

        <TextField
          label="Nama Perumahan"
          value={nama}
          onChangeText={(text) => {
            setNama(text);
            if (formError) setFormError(null);
          }}
          placeholder="Contoh: Perumahan Griya Asri"
          autoCapitalize="words"
          editable={!saving}
        />
        <TextField
          label="Alamat"
          value={alamat}
          onChangeText={(text) => {
            setAlamat(text);
            if (formError) setFormError(null);
          }}
          placeholder="Contoh: Jl. Raya Cibaduyut No. 10"
          autoCapitalize="words"
          editable={!saving}
        />
        <TextField
          label="Kota"
          value={kota}
          onChangeText={(text) => {
            setKota(text);
            if (formError) setFormError(null);
          }}
          placeholder="Contoh: Bandung"
          autoCapitalize="words"
          editable={!saving}
        />

        <View style={styles.formActions}>
          {editing ? (
            <Button
              title="Batal"
              variant="secondary"
              size="md"
              disabled={saving}
              onPress={cancelEdit}
              style={styles.flex}
            />
          ) : null}
          <Button
            title={editing ? 'Simpan' : 'Simpan Perumahan'}
            icon={editing ? 'content-save' : 'home-plus'}
            size="md"
            loading={saving}
            onPress={() => {
              void save();
            }}
            style={styles.flex}
          />
        </View>
      </View>

      {loading && list.length === 0 ? (
        <LoadingView message="Memuat data perumahan..." />
      ) : list.length === 0 ? (
        <EmptyState
          icon="home-city-outline"
          title={error ? 'Data Belum Tersedia' : 'Belum Ada Perumahan'}
          message="Tambahkan perumahan pertama dengan formulir di atas agar warga dapat mendaftar."
        />
      ) : (
        <View style={styles.list}>
          {list.map((item) => (
            <View key={item.id} style={styles.itemCard}>
              <View style={styles.flex}>
                <Text style={typography.titleMd} numberOfLines={1}>
                  {item.nama}
                </Text>
                <Text style={styles.itemMeta} numberOfLines={1}>
                  {item.users_count ?? 0} warga • {item.emergencies_count ?? 0} panggilan
                </Text>
                <Text style={styles.itemAddress} numberOfLines={1}>
                  {item.alamat}
                  {item.kota ? `, ${item.kota}` : ''}
                </Text>
              </View>
              <View style={styles.itemActions}>
                <IconButton
                  icon="pencil-outline"
                  tone="soft"
                  size={36}
                  iconSize={18}
                  accessibilityLabel={`Edit ${item.nama}`}
                  onPress={() => openEdit(item)}
                />
                <IconButton
                  icon="delete-outline"
                  tone="danger"
                  size={36}
                  iconSize={18}
                  accessibilityLabel={`Hapus ${item.nama}`}
                  onPress={() => openDelete(item)}
                />
              </View>
            </View>
          ))}
        </View>
      )}

      <AppModal
        visible={deleting !== null}
        onClose={closeDelete}
        dismissible={!deleteBusy}
        title="Hapus Perumahan?"
        subtitle={
          deleting
            ? `${deleting.nama} akan dihapus permanen. Perumahan yang masih memiliki warga terdaftar tidak dapat dihapus.`
            : undefined
        }>
        {deleteError ? <Banner tone="danger" message={deleteError} /> : null}
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={deleteBusy}
            onPress={closeDelete}
            style={styles.flex}
          />
          <Button
            title="Ya, Hapus"
            variant="danger"
            size="md"
            icon="delete-outline"
            loading={deleteBusy}
            onPress={() => {
              void confirmDelete();
            }}
            style={styles.flexPrimary}
          />
        </ModalActions>
      </AppModal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  flexPrimary: { flex: 1.4 },
  root: { gap: 12 },

  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 12,
  },
  formActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },

  list: { gap: 8 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
  },
  itemMeta: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  itemAddress: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
});
