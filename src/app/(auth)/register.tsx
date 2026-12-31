import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppModal,
  Banner,
  Button,
  Card,
  Icon,
  PasswordToggle,
  Screen,
  ScreenHeader,
  TextField,
  scrollContentStyle,
} from '@/components/ui';
import { colors, radius, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { api, ApiError, type Perumahan } from '@/lib/api';

export default function RegisterScreen() {
  const { register, isSubmitting } = useAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [alamat, setAlamat] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [perumahanList, setPerumahanList] = useState<Perumahan[]>([]);
  const [perumahanId, setPerumahanId] = useState<number | null>(null);
  const [loadingPerumahan, setLoadingPerumahan] = useState(true);
  const [perumahanError, setPerumahanError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const selectedPerumahan = perumahanList.find((item) => item.id === perumahanId) ?? null;

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const list = await api.getPublicPerumahan();
        if (cancelled) return;
        setPerumahanList(list);
        setPerumahanError(null);
        if (list.length === 1) setPerumahanId(list[0].id);
      } catch (err) {
        if (cancelled) return;
        setPerumahanError(err instanceof ApiError ? err.message : 'Gagal memuat daftar perumahan.');
      } finally {
        if (!cancelled) setLoadingPerumahan(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const retryLoadPerumahan = () => {
    setLoadingPerumahan(true);
    setPerumahanError(null);
    setReloadKey((value) => value + 1);
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/login');
  };

  const handleRegister = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    if (!phone.trim()) {
      setError('Nomor HP wajib diisi.');
      return;
    }
    if (!perumahanId) {
      setError('Pilih perumahan tempat Anda tinggal.');
      return;
    }
    if (!alamat.trim()) {
      setError('Alamat rumah (blok/nomor) wajib diisi.');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (password !== confirm) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    try {
      await register({
        name: name.trim(),
        phone: phone.trim(),
        perumahan_id: perumahanId,
        alamat: alamat.trim(),
        password,
        password_confirmation: confirm,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Pendaftaran gagal. Silakan coba lagi.');
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title="Daftar Akun Baru"
        subtitle="Lengkapi data diri Anda"
        onBack={handleBack}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={scrollContentStyle}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Text style={styles.intro}>
            Lengkapi data di bawah ini. Setelah mendaftar, Anda langsung masuk dan bisa memakai
            tombol darurat di perumahan Anda.
          </Text>

          {error ? <Banner tone="danger" message={error} /> : null}

          <Card style={styles.formCard}>
            <TextField
              label="Nama Lengkap"
              icon="account-outline"
              value={name}
              onChangeText={setName}
              placeholder="Contoh: Ahmad Fauzi"
              autoCapitalize="words"
              autoCorrect={false}
            />

            <TextField
              label="Nomor HP"
              icon="cellphone"
              value={phone}
              onChangeText={setPhone}
              placeholder="Contoh: 081234567890"
              keyboardType="phone-pad"
              autoCorrect={false}
              helper="Nomor HP dipakai untuk masuk ke aplikasi."
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Perumahan</Text>
              <Pressable
                onPress={() => setPickerOpen(true)}
                style={({ pressed }) => [
                  styles.selector,
                  pressed ? { backgroundColor: colors.surfaceContainer } : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Pilih perumahan">
                <Icon name="home-city-outline" size={20} color={colors.onSurfaceVariant} />
                <View style={styles.flex}>
                  {selectedPerumahan ? (
                    <>
                      <Text style={typography.bodyLgMedium}>{selectedPerumahan.nama}</Text>
                      <Text style={styles.selectorSub}>
                        {selectedPerumahan.alamat}, {selectedPerumahan.kota}
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.placeholder}>
                      {loadingPerumahan
                        ? 'Memuat daftar perumahan...'
                        : 'Ketuk untuk memilih perumahan'}
                    </Text>
                  )}
                </View>
                <Icon name="chevron-down" size={20} color={colors.onSurfaceVariant} />
              </Pressable>
              {perumahanError ? (
                <View style={styles.perumahanError}>
                  <Text style={styles.errorText}>{perumahanError}</Text>
                  <Button
                    title="Coba Lagi"
                    variant="outline"
                    size="sm"
                    icon="refresh"
                    onPress={retryLoadPerumahan}
                    style={styles.retryButton}
                  />
                </View>
              ) : (
                <Text style={styles.helper}>
                  Perumahan belum terdaftar? Minta pengurus mendaftarkannya terlebih dahulu.
                </Text>
              )}
            </View>

            <TextField
              label="Alamat Rumah (Blok / Nomor)"
              icon="map-marker-outline"
              value={alamat}
              onChangeText={setAlamat}
              placeholder="Contoh: Blok B1 / No. 12"
              autoCapitalize="words"
            />

            <TextField
              label="Kata Sandi"
              icon="lock-outline"
              value={password}
              onChangeText={setPassword}
              placeholder="Minimal 6 karakter"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              right={
                <PasswordToggle
                  visible={showPassword}
                  onToggle={() => setShowPassword((value) => !value)}
                />
              }
            />

            <TextField
              label="Ulangi Kata Sandi"
              icon="lock-outline"
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Ketik ulang kata sandi"
              secureTextEntry={!showConfirm}
              autoCapitalize="none"
              autoCorrect={false}
              right={
                <PasswordToggle
                  visible={showConfirm}
                  onToggle={() => setShowConfirm((value) => !value)}
                />
              }
            />
          </Card>

          <Button
            title="Daftar & Masuk"
            iconRight="arrow-right"
            loading={isSubmitting}
            onPress={() => {
              void handleRegister();
            }}
          />

          <Pressable
            onPress={handleBack}
            style={styles.linkButton}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke halaman masuk">
            <Text style={styles.linkMuted}>Sudah punya akun? </Text>
            <Text style={styles.link}>Masuk di sini</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <AppModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Pilih Perumahan"
        subtitle="Pilih perumahan tempat Anda tinggal.">
        {perumahanList.length === 0 ? (
          <Banner
            tone="warning"
            message={perumahanError ?? 'Belum ada data perumahan yang bisa dipilih.'}
          />
        ) : (
          perumahanList.map((item) => {
            const active = item.id === perumahanId;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  setPerumahanId(item.id);
                  setPickerOpen(false);
                }}
                style={({ pressed }) => [
                  styles.optionRow,
                  active ? styles.optionRowActive : null,
                  pressed ? { opacity: 0.85 } : null,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}>
                <Icon
                  name={active ? 'radiobox-marked' : 'radiobox-blank'}
                  size={22}
                  color={active ? colors.primary : colors.textMuted}
                />
                <View style={styles.flex}>
                  <Text style={typography.titleMd}>{item.nama}</Text>
                  <Text style={styles.optionSub}>
                    {item.alamat}, {item.kota}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </AppModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  intro: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
  },
  formCard: { gap: 16 },
  fieldGroup: { gap: 6 },
  fieldLabel: {
    ...typography.labelMd,
    color: colors.onSurfaceVariant,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  selectorSub: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  placeholder: {
    ...typography.bodyLg,
    color: colors.textMuted,
  },
  helper: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    lineHeight: 18,
  },
  perumahanError: { gap: 8 },
  errorText: {
    ...typography.labelSm,
    color: colors.danger,
    lineHeight: 18,
  },
  retryButton: { alignSelf: 'flex-start' },
  linkButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  linkMuted: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
  },
  link: {
    ...typography.bodyMdMedium,
    color: colors.primary,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surface,
    minHeight: 64,
  },
  optionRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceContainerLow,
  },
  optionSub: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
});
