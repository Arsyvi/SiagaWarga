import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AppModal,
  Avatar,
  Badge,
  Banner,
  Button,
  Icon,
  ModalActions,
  PasswordToggle,
  Screen,
  ScreenFooter,
  ScreenHeader,
  TextField,
} from '@/components/ui';
import { colors, fonts, radius, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { api, ApiError, type User } from '@/lib/api';
import { formatDate, formatDateTimeWib, formatPhone, isStaffRole, roleLabel } from '@/lib/format';

function mergeUser(updated: User, previous: User): User {
  return { ...previous, ...updated, perumahan: updated.perumahan ?? previous.perumahan };
}

export default function AkunScreen() {
  const { user, token, applyUser, logout, refreshUser } = useAuth();

  const [notice, setNotice] = useState<string | null>(null);

  const [profileModal, setProfileModal] = useState(false);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [alamat, setAlamat] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [panicModal, setPanicModal] = useState(false);
  const [panicMessage, setPanicMessage] = useState('');
  const [panicError, setPanicError] = useState<string | null>(null);
  const [savingPanic, setSavingPanic] = useState(false);

  const [passwordModal, setPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const [logoutVisible, setLogoutVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshUser();
    }, [refreshUser]),
  );

  if (!user || !token) return null;

  const customMessage = (user.panic_message ?? '').trim();

  const openEditProfile = () => {
    setNotice(null);
    setPhone(user.phone ?? '');
    setEmail(user.email ?? '');
    setAlamat(user.alamat ?? '');
    setProfileError(null);
    setProfileModal(true);
  };

  const saveProfile = async () => {
    if (savingProfile) return;
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedAlamat = alamat.trim();
    if (!trimmedPhone) {
      setProfileError('Nomor HP wajib diisi.');
      return;
    }
    if (!trimmedEmail) {
      setProfileError('Email wajib diisi.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileError('Format email tidak valid.');
      return;
    }
    if (!trimmedAlamat) {
      setProfileError('Alamat rumah wajib diisi.');
      return;
    }
    setSavingProfile(true);
    setProfileError(null);
    try {
      const updated = await api.updateProfile(token, {
        phone: trimmedPhone,
        email: trimmedEmail,
        alamat: trimmedAlamat,
      });
      applyUser(mergeUser(updated, user));
      setPhone(updated.phone ?? '');
      setEmail(updated.email ?? '');
      setAlamat(updated.alamat ?? '');
      setProfileModal(false);
      setNotice('Data kontak berhasil diperbarui.');
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : 'Gagal menyimpan data. Coba lagi.');
    } finally {
      setSavingProfile(false);
    }
  };

  const openPanicModal = () => {
    setNotice(null);
    setPanicMessage(user.panic_message ?? '');
    setPanicError(null);
    setPanicModal(true);
  };

  const savePanicMessage = async () => {
    if (savingPanic) return;
    const trimmed = panicMessage.trim();
    if (trimmed.length > 300) {
      setPanicError('Pesan darurat maksimal 300 karakter.');
      return;
    }
    setSavingPanic(true);
    setPanicError(null);
    try {
      const updated = await api.updateProfile(token, {
        panic_message: trimmed === '' ? null : trimmed,
      });
      applyUser(mergeUser(updated, user));
      setPanicMessage(updated.panic_message ?? '');
      setPanicModal(false);
      setNotice(
        updated.panic_message
          ? 'Pesan darurat berhasil disimpan.'
          : 'Pesan khusus dihapus. Pesan darurat bawaan akan dipakai saat tombol ditekan.',
      );
    } catch (err) {
      setPanicError(
        err instanceof ApiError ? err.message : 'Gagal menyimpan pesan darurat. Coba lagi.',
      );
    } finally {
      setSavingPanic(false);
    }
  };

  const openPasswordModal = () => {
    setNotice(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setPasswordError(null);
    setPasswordModal(true);
  };

  const savePassword = async () => {
    if (savingPassword) return;
    if (!currentPassword) {
      setPasswordError('Kata sandi saat ini wajib diisi.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    try {
      const result = await api.updatePassword(token, {
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordModal(false);
      setNotice(result.message || 'Kata sandi berhasil diubah.');
    } catch (err) {
      setPasswordError(
        err instanceof ApiError ? err.message : 'Gagal mengubah kata sandi. Coba lagi.',
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const confirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setLogoutVisible(false);
    }
  };

  const identityBadge = user.is_suspended
    ? {
        tone: 'danger' as const,
        dot: colors.danger,
        label: `Disuspend s.d. ${formatDate(user.suspended_until)}`,
      }
    : user.role === 'owner'
      ? { tone: 'warning' as const, dot: colors.warning, label: 'Owner • Akses Penuh' }
      : user.role === 'admin'
        ? { tone: 'info' as const, dot: '#FFFFFF', label: 'Pak RT' }
        : { tone: 'success' as const, dot: colors.success, label: 'Warga Terdaftar' };

  const perumahanName = user.perumahan?.nama ?? 'Perumahan Anda';
  const locationText = user.alamat
    ? `${user.alamat}${user.perumahan?.nama ? `, ${user.perumahan.nama}` : ''}`
    : perumahanName;
  const staff = isStaffRole(user.role);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Akun Warga"
        subtitle={`${perumahanName}${user.perumahan?.kota ? ` • ${user.perumahan.kota}` : ''}`}
      />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {notice ? <Banner tone="success" message={notice} /> : null}

        {/* Kartu identitas */}
        <View style={styles.identityCard}>
          <Avatar name={user.name} size={56} tone={user.is_suspended ? 'danger' : 'primary'} />
          <View style={styles.flex}>
            <Text style={typography.headlineMd} numberOfLines={1}>
              {user.name}
            </Text>
            <View style={styles.badgeWrap}>
              <Badge tone={identityBadge.tone} dot={identityBadge.dot} label={identityBadge.label} />
            </View>
          </View>
        </View>

        {user.is_suspended ? (
          <Banner
            tone="warning"
            icon="lock-outline"
            title="Akun Disuspend"
            message={`Tombol darurat tidak dapat dipakai sampai ${formatDateTimeWib(
              user.suspended_until,
            )}.${user.suspension_reason ? ` Alasan: ${user.suspension_reason}` : ''}`}
          />
        ) : null}

        {/* Data & alamat */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={typography.titleMd}>Data &amp; Alamat</Text>
            <Pressable
              onPress={openEditProfile}
              hitSlop={6}
              style={styles.editLink}
              accessibilityRole="button"
              accessibilityLabel="Ubah data diri">
              <Icon name="pencil-outline" size={15} color={colors.primary} />
              <Text style={styles.editLinkText}>Ubah Data</Text>
            </Pressable>
          </View>

          <View style={styles.dataRow}>
            <Text style={styles.dataLabel}>NIK</Text>
            <Text style={typography.monoMd}>{user.nik ?? '-'}</Text>
          </View>

          <View style={[styles.dataRow, styles.dataRowDivider]}>
            <Text style={styles.dataLabel}>Nomor HP</Text>
            <Text style={typography.monoMd}>{formatPhone(user.phone)}</Text>
          </View>

          <View style={[styles.dataRow, styles.dataRowDivider]}>
            <Text style={styles.dataLabel}>Email</Text>
            <Text style={typography.bodyMd}>{user.email ?? '-'}</Text>
          </View>

          <View style={[styles.dataRow, styles.dataRowDivider]}>
            <Text style={styles.dataLabel}>Alamat Rumah</Text>
            <Text style={typography.bodyMd}>{user.alamat ?? '-'}</Text>
          </View>

          <View style={[styles.dataRow, styles.dataRowDivider]}>
            <Text style={styles.dataLabel}>Perumahan</Text>
            <Text style={typography.bodyMd}>
              {user.perumahan?.nama ?? '-'}
              {user.perumahan?.kota ? `, ${user.perumahan.kota}` : ''}
            </Text>
          </View>

          <Text style={styles.dataNote}>
            Nama, NIK, dan perumahan hanya dapat diubah oleh Pak RT atau Owner.
          </Text>
        </View>

        {/* Pengaturan siaga */}
        <View style={styles.card}>
          <Text style={typography.titleMd}>Pengaturan Siaga</Text>

          <Pressable
            onPress={openPanicModal}
            style={({ pressed }) => [
              styles.settingRow,
              pressed ? { opacity: 0.8 } : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Atur pesan darurat saya">
            <View style={styles.flex}>
              <Text style={typography.labelLg}>Pesan Darurat Saya</Text>
              <Text style={styles.settingSub} numberOfLines={1}>
                {customMessage || 'Pesan darurat bawaan'}
              </Text>
            </View>
            <Icon name="pencil-outline" size={18} color={colors.onSurfaceVariant} />
          </Pressable>

          <Pressable
            onPress={openPasswordModal}
            style={({ pressed }) => [
              styles.settingRow,
              styles.dataRowDivider,
              pressed ? { opacity: 0.8 } : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Ubah kata sandi">
            <View style={styles.flex}>
              <Text style={typography.labelLg}>Ubah Kata Sandi</Text>
              <Text style={styles.settingSub}>Perbarui kata sandi akun Anda</Text>
            </View>
            <Icon name="key-outline" size={18} color={colors.onSurfaceVariant} />
          </Pressable>
        </View>

        {/* Mode pengelola */}
        {staff ? (
          <View style={styles.modeGrid}>
            <Pressable
              onPress={() => router.push('/kelola')}
              style={({ pressed }) => [
                styles.modeCard,
                pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Buka Panel Pak RT">
              <View style={[styles.modeIcon, { backgroundColor: colors.surfaceContainerHigh }]}>
                <Icon name="shield-account" size={20} color={colors.tertiary} />
              </View>
              <Text style={styles.modeLabel} numberOfLines={1}>
                Panel Pak RT
              </Text>
            </Pressable>

            {user.role === 'owner' ? (
              <Pressable
                onPress={() => router.push('/peran')}
                style={({ pressed }) => [
                  styles.modeCard,
                  pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Buka Panel Owner">
                <View style={[styles.modeIcon, { backgroundColor: colors.warningSoft }]}>
                  <Icon name="shield-crown" size={20} color={colors.warningDark} />
                </View>
                <Text style={styles.modeLabel} numberOfLines={1}>
                  Panel Owner
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <Button
          title="Keluar dari Akun"
          variant="dangerOutline"
          size="lg"
          icon="logout"
          onPress={() => {
            setNotice(null);
            setLogoutVisible(true);
          }}
        />

        <Text style={styles.roleNote}>
          Peran Anda: {roleLabel(user.role)} —{' '}
          {user.role === 'owner'
            ? 'akses penuh termasuk mengatur Pak RT.'
            : user.role === 'admin'
              ? 'kelola data warga & suspend.'
              : 'gunakan tombol darurat dan bantu tetangga.'}
        </Text>
      </ScrollView>

      <ScreenFooter text={locationText} right="GPS AKTIF" />

      {/* Modal ubah data diri */}
      <AppModal
        visible={profileModal}
        onClose={() => {
          if (!savingProfile) setProfileModal(false);
        }}
        dismissible={!savingProfile}
        title="Ubah Data"
        subtitle="Hanya nomor HP, email, dan alamat rumah yang dapat diubah sendiri.">
        {profileError ? <Banner tone="danger" message={profileError} /> : null}

        <View style={styles.lockedCard}>
          <View style={styles.lockedRow}>
            <Text style={styles.lockedLabel}>Nama</Text>
            <Text style={styles.lockedValue} numberOfLines={1}>
              {user.name}
            </Text>
          </View>
          <View style={styles.lockedRow}>
            <Text style={styles.lockedLabel}>NIK</Text>
            <Text style={styles.lockedValueMono} numberOfLines={1}>
              {user.nik ?? '-'}
            </Text>
          </View>
          <View style={styles.lockedRow}>
            <Text style={styles.lockedLabel}>Perumahan</Text>
            <Text style={styles.lockedValue} numberOfLines={1}>
              {user.perumahan?.nama ?? '-'}
            </Text>
          </View>
          <Text style={styles.profileNote}>
            Nama, NIK, dan perumahan tidak dapat diubah sendiri. Hubungi Pak RT atau Owner jika ada
            kekeliruan.
          </Text>
        </View>

        <TextField
          label="Nomor HP"
          icon="cellphone"
          value={phone}
          onChangeText={(text) => {
            setPhone(text);
            if (profileError) setProfileError(null);
          }}
          placeholder="Contoh: 081234567890"
          keyboardType="phone-pad"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={25}
          testID="profile-phone"
        />
        <TextField
          label="Email"
          icon="email-outline"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            if (profileError) setProfileError(null);
          }}
          placeholder="nama@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={100}
          testID="profile-email"
        />
        <TextField
          label="Alamat Rumah (Blok / Nomor)"
          icon="map-marker-outline"
          value={alamat}
          onChangeText={(text) => {
            setAlamat(text);
            if (profileError) setProfileError(null);
          }}
          placeholder="Contoh: Blok B1 / No. 12"
          autoCapitalize="words"
          maxLength={120}
          testID="profile-alamat"
        />
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={savingProfile}
            onPress={() => setProfileModal(false)}
            style={styles.flex}
          />
          <Button
            title="Simpan"
            size="md"
            loading={savingProfile}
            onPress={() => {
              void saveProfile();
            }}
            style={styles.flexPrimary}
          />
        </ModalActions>
      </AppModal>

      {/* Modal pesan darurat */}
      <AppModal
        visible={panicModal}
        onClose={() => {
          if (!savingPanic) setPanicModal(false);
        }}
        dismissible={!savingPanic}
        title="Pesan Darurat Saya"
        subtitle="Pesan ini otomatis terisi saat Anda menekan tombol darurat.">
        {panicError ? <Banner tone="danger" message={panicError} /> : null}
        <TextField
          label="Pesan Darurat"
          value={panicMessage}
          onChangeText={(text) => {
            setPanicMessage(text);
            if (panicError) setPanicError(null);
          }}
          placeholder="Contoh: Tolong! Ada orang tidak dikenal di depan rumah saya."
          multiline
          maxLength={300}
          helper={`${panicMessage.length}/300 karakter. Kosongkan untuk memakai pesan darurat bawaan.`}
        />
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={savingPanic}
            onPress={() => setPanicModal(false)}
            style={styles.flex}
          />
          <Button
            title="Simpan"
            size="md"
            loading={savingPanic}
            onPress={() => {
              void savePanicMessage();
            }}
            style={styles.flexPrimary}
          />
        </ModalActions>
      </AppModal>

      {/* Modal ubah kata sandi */}
      <AppModal
        visible={passwordModal}
        onClose={() => {
          if (!savingPassword) setPasswordModal(false);
        }}
        dismissible={!savingPassword}
        title="Ubah Kata Sandi"
        subtitle="Gunakan kata sandi yang mudah Anda ingat namun sulit ditebak.">
        {passwordError ? <Banner tone="danger" message={passwordError} /> : null}
        <TextField
          label="Kata Sandi Saat Ini"
          icon="lock-outline"
          value={currentPassword}
          onChangeText={(text) => {
            setCurrentPassword(text);
            if (passwordError) setPasswordError(null);
          }}
          placeholder="Masukkan kata sandi saat ini"
          secureTextEntry={!showCurrent}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          right={
            <PasswordToggle
              visible={showCurrent}
              onToggle={() => setShowCurrent((value) => !value)}
            />
          }
        />
        <TextField
          label="Kata Sandi Baru"
          icon="lock-outline"
          value={newPassword}
          onChangeText={(text) => {
            setNewPassword(text);
            if (passwordError) setPasswordError(null);
          }}
          placeholder="Minimal 6 karakter"
          secureTextEntry={!showNew}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          right={
            <PasswordToggle
              visible={showNew}
              onToggle={() => setShowNew((value) => !value)}
            />
          }
        />
        <TextField
          label="Ulangi Kata Sandi Baru"
          icon="lock-outline"
          value={confirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
            if (passwordError) setPasswordError(null);
          }}
          placeholder="Ketik ulang kata sandi baru"
          secureTextEntry={!showConfirm}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          right={
            <PasswordToggle
              visible={showConfirm}
              onToggle={() => setShowConfirm((value) => !value)}
            />
          }
        />
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={savingPassword}
            onPress={() => setPasswordModal(false)}
            style={styles.flex}
          />
          <Button
            title="Simpan"
            size="md"
            icon="key-outline"
            loading={savingPassword}
            onPress={() => {
              void savePassword();
            }}
            style={styles.flexPrimary}
          />
        </ModalActions>
      </AppModal>

      {/* Modal keluar */}
      <AppModal
        visible={logoutVisible}
        onClose={() => {
          if (!loggingOut) setLogoutVisible(false);
        }}
        dismissible={!loggingOut}
        title="Keluar dari Akun?"
        subtitle="Anda perlu masuk kembali dengan NIK dan kata sandi untuk memakai SiagaWarga.">
        <ModalActions>
          <Button
            title="Batal"
            variant="secondary"
            size="md"
            disabled={loggingOut}
            onPress={() => setLogoutVisible(false)}
            style={styles.flex}
          />
          <Button
            title="Ya, Keluar"
            variant="danger"
            size="md"
            icon="logout"
            loading={loggingOut}
            onPress={() => {
              void confirmLogout();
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
    paddingBottom: 20,
    gap: 16,
  },

  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
  },
  badgeWrap: { flexDirection: 'row', marginTop: 4 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  editLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingLeft: 8,
  },
  editLinkText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.primary,
  },
  dataRow: { gap: 2, paddingTop: 4 },
  dataRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
    paddingTop: 8,
  },
  dataLabel: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  dataNote: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    lineHeight: 18,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  lockedCard: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 12,
    gap: 6,
  },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  lockedLabel: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  lockedValue: {
    ...typography.bodyMd,
    flex: 1,
    textAlign: 'right',
    color: colors.onSurface,
  },
  lockedValueMono: {
    ...typography.monoMd,
    flex: 1,
    textAlign: 'right',
    color: colors.onSurface,
  },
  profileNote: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    lineHeight: 17,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  settingRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 4,
  },
  settingSub: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    marginTop: 1,
  },

  modeGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  modeCard: {
    flex: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 8,
  },
  modeIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeLabel: {
    ...typography.labelLg,
    flexShrink: 1,
  },
  roleNote: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});
