import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Icon, TextField } from '@/components/ui';
import { colors, radius, typography } from '@/constants/theme';
import type { IconName } from '@/lib/format';

export type ResidentFormValues = {
  name: string;
  nik: string;
  phone: string;
  email: string;
  alamat: string;
};

type FieldKey = keyof ResidentFormValues;
type FieldErrors = Partial<Record<FieldKey, string>>;

type ResidentFormProps = {
  mode: 'create' | 'edit';
  initialValues?: Partial<ResidentFormValues>;
  /** Nama perumahan tunggal yang ditampilkan sebagai informasi terkunci. */
  perumahanName?: string;
  busy: boolean;
  error?: string | null;
  onClearError?: () => void;
  onSubmit: (values: ResidentFormValues) => Promise<boolean>;
  onCancel?: () => void;
  submitLabel?: string;
};

function normalizePhoneInput(value: string): string {
  let phone = value.replace(/[^0-9+]/g, '');
  if (phone.startsWith('+62')) phone = `0${phone.slice(3)}`;
  else if (phone.startsWith('62')) phone = `0${phone.slice(2)}`;
  return phone;
}

function FormSection({
  icon,
  title,
  hint,
  children,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Icon name={icon} size={19} color={colors.primary} />
        </View>
        <View style={styles.sectionTitleGroup}>
          <Text style={typography.titleMd}>{title}</Text>
          {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

export function ResidentForm({
  mode,
  initialValues,
  perumahanName,
  busy,
  error,
  onClearError,
  onSubmit,
  onCancel,
  submitLabel,
}: ResidentFormProps) {
  const initial = initialValues ?? {};
  const [name, setName] = useState(initial.name ?? '');
  const [nik, setNik] = useState(initial.nik ?? '');
  const [phone, setPhone] = useState(initial.phone ?? '');
  const [email, setEmail] = useState(initial.email ?? '');
  const [alamat, setAlamat] = useState(initial.alamat ?? '');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const clearFieldError = (key: FieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    onClearError?.();
  };

  const validate = (): ResidentFormValues | null => {
    const errors: FieldErrors = {};
    const trimmedName = name.trim();
    const trimmedNik = nik.replace(/\D/g, '');
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedAlamat = alamat.trim();

    if (!trimmedName) errors.name = 'Nama warga wajib diisi.';
    if (!trimmedNik) errors.nik = 'NIK wajib diisi.';
    else if (trimmedNik.length !== 16) errors.nik = 'NIK harus 16 digit angka.';

    if (!trimmedPhone) {
      errors.phone = 'Nomor telepon wajib diisi.';
    } else {
      const normalizedPhone = normalizePhoneInput(trimmedPhone);
      if (!/^0[0-9]{8,14}$/.test(normalizedPhone)) {
        errors.phone = 'Nomor telepon tidak valid. Contoh: 081234567890.';
      }
    }

    if (!trimmedEmail) errors.email = 'Email wajib diisi.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Format email tidak valid.';
    }

    if (!trimmedAlamat) errors.alamat = 'Alamat rumah wajib diisi.';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return null;

    return {
      name: trimmedName,
      nik: trimmedNik,
      phone: trimmedPhone,
      email: trimmedEmail,
      alamat: trimmedAlamat,
    };
  };

  const handleSubmit = async () => {
    if (busy) return;
    onClearError?.();
    const values = validate();
    if (!values) return;

    const success = await onSubmit(values);
    if (success && mode === 'create') {
      setName('');
      setNik('');
      setPhone('');
      setEmail('');
      setAlamat('');
      setFieldErrors({});
    }
  };

  return (
    <View style={styles.root}>
      {mode === 'create' ? (
        <View style={styles.infoStrip}>
          <Icon name="information-outline" size={18} color={colors.tertiary} />
          <Text style={styles.infoStripText}>
            Warga baru langsung dapat masuk memakai NIK. Kata sandi awal sama dengan NIK.
          </Text>
        </View>
      ) : null}

      {error ? <Banner tone="danger" message={error} /> : null}

      <FormSection
        icon="account-details-outline"
        title="Data Pribadi"
        hint="Sesuaikan penulisan dengan KTP warga.">
        <TextField
          label="Nama Warga"
          icon="account-outline"
          value={name}
          onChangeText={(text) => {
            setName(text);
            clearFieldError('name');
          }}
          placeholder="Contoh: Ahmad Fauzi"
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={100}
          error={fieldErrors.name}
          testID="resident-name"
        />
        <TextField
          label="Nomor NIK"
          icon="card-account-details-outline"
          value={nik}
          onChangeText={(text) => {
            setNik(text.replace(/\D/g, '').slice(0, 16));
            clearFieldError('nik');
          }}
          placeholder="Masukkan 16 digit NIK"
          keyboardType="number-pad"
          maxLength={16}
          autoCapitalize="none"
          autoCorrect={false}
          mono
          error={fieldErrors.nik}
          helper="16 digit angka. NIK juga menjadi kata sandi awal warga."
          testID="resident-nik"
        />
      </FormSection>

      <FormSection
        icon="phone-outline"
        title="Kontak & Alamat"
        hint="Agar warga lain mudah menghubungi dan menemukan rumah.">
        <TextField
          label="Nomor Telepon"
          icon="cellphone"
          value={phone}
          onChangeText={(text) => {
            setPhone(text);
            clearFieldError('phone');
          }}
          placeholder="Contoh: 081234567890"
          keyboardType="phone-pad"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={25}
          error={fieldErrors.phone}
          testID="resident-phone"
        />
        <TextField
          label="Email"
          icon="email-outline"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            clearFieldError('email');
          }}
          placeholder="nama@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={100}
          error={fieldErrors.email}
          testID="resident-email"
        />
        <TextField
          label="Alamat Rumah (Blok / Nomor)"
          icon="map-marker-outline"
          value={alamat}
          onChangeText={(text) => {
            setAlamat(text);
            clearFieldError('alamat');
          }}
          placeholder="Contoh: Blok B1 / No. 12"
          autoCapitalize="words"
          maxLength={120}
          error={fieldErrors.alamat}
          testID="resident-alamat"
        />
      </FormSection>

      <FormSection
        icon="home-city-outline"
        title="Perumahan"
        hint="Semua warga terdaftar di satu perumahan yang sama.">
        <View style={styles.lockedRow}>
          <View style={styles.lockedIcon}>
            <Icon name="home-city-outline" size={18} color={colors.tertiary} />
          </View>
          <View style={styles.lockedBody}>
            <Text style={typography.titleMd} numberOfLines={1}>
              {perumahanName ?? 'Perumahan Anda'}
            </Text>
            <Text style={styles.lockedHint}>Perumahan utama aplikasi. Tidak dapat diubah.</Text>
          </View>
        </View>
      </FormSection>

      <View style={styles.actions}>
        {onCancel ? (
          <Button
            title="Batal"
            variant="secondary"
            size="lg"
            disabled={busy}
            onPress={onCancel}
            style={styles.actionSecondary}
          />
        ) : null}
        <Button
          title={mode === 'create' ? 'Simpan Data Warga' : (submitLabel ?? 'Simpan Perubahan')}
          variant="primary"
          size="lg"
          icon={mode === 'create' ? 'account-plus' : 'content-save-outline'}
          loading={busy}
          onPress={() => {
            void handleSubmit();
          }}
          style={styles.actionPrimary}
          testID="resident-form-submit"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  infoStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.tertiarySoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 12,
  },
  infoStripText: {
    ...typography.bodyMd,
    color: colors.tertiary,
    flex: 1,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitleGroup: { flex: 1, minWidth: 0 },
  sectionHint: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    marginTop: 1,
    lineHeight: 17,
  },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 12,
    minHeight: 56,
  },
  lockedIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedBody: { flex: 1, minWidth: 0 },
  lockedHint: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  actionPrimary: { flex: 1.5 },
  actionSecondary: { flex: 1 },
});
