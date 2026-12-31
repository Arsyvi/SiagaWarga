import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppModal,
  Banner,
  Button,
  FilterChip,
  IconButton,
  ModalActions,
  TextField,
} from '@/components/ui';
import { colors, radius, typography } from '@/constants/theme';

const QUICK_DAYS = [1, 3, 7, 14];
const MIN_DAYS = 1;
const MAX_DAYS = 90;

const REASON_PRESETS = [
  {
    label: 'Sering tekan tanpa darurat',
    reason: 'Pencet tombol darurat berulang kali tanpa kejadian darurat.',
  },
  {
    label: 'Penyalahgunaan tombol',
    reason: 'Menyalahgunakan tombol darurat untuk hal yang tidak mendesak.',
  },
  {
    label: 'Laporan warga',
    reason: 'Laporan warga: mengganggu ketertiban perumahan.',
  },
];

/**
 * Modal "Atur Durasi Suspend" sesuai desain Stitch Panel Ketua RT:
 * stepper durasi, chip cepat 1/3/7/14 hari, preset alasan, dan kolom alasan wajib.
 * Dipakai di Panel Ketua RT maupun layar detail warga.
 */
export function SuspendModal({
  targetName,
  busy,
  error,
  onClearError,
  onClose,
  onSubmit,
}: {
  targetName: string;
  busy: boolean;
  error: string | null;
  onClearError?: () => void;
  onClose: () => void;
  onSubmit: (payload: { days: number; reason: string }) => void | Promise<void>;
}) {
  const [days, setDays] = useState(3);
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const shownError = localError ?? error;

  const clearError = () => {
    if (localError) setLocalError(null);
    onClearError?.();
  };

  const changeDays = (next: number) => {
    if (busy) return;
    setDays(Math.min(MAX_DAYS, Math.max(MIN_DAYS, next)));
  };

  const submit = () => {
    if (busy) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setLocalError('Alasan suspend wajib diisi.');
      return;
    }
    if (trimmed.length > 200) {
      setLocalError('Alasan suspend maksimal 200 karakter.');
      return;
    }
    setLocalError(null);
    void onSubmit({ days, reason: trimmed });
  };

  return (
    <AppModal
      visible
      onClose={() => {
        if (!busy) onClose();
      }}
      dismissible={!busy}
      title="Atur Durasi Suspend"
      subtitle={`Warga: ${targetName}`}>
      {shownError ? <Banner tone="danger" message={shownError} /> : null}

      <View style={styles.group}>
        <Text style={styles.groupLabel}>
          Durasi tidak bisa menggunakan panic button (hari)
        </Text>
        <View style={styles.stepperRow}>
          <IconButton
            icon="minus"
            tone="soft"
            size={44}
            iconSize={20}
            accessibilityLabel="Kurangi 1 hari"
            disabled={busy || days <= MIN_DAYS}
            onPress={() => changeDays(days - 1)}
          />
          <View style={styles.daysBox} accessibilityLabel={`Durasi ${days} hari`}>
            <Text style={styles.daysValue}>{days}</Text>
          </View>
          <IconButton
            icon="plus"
            tone="soft"
            size={44}
            iconSize={20}
            accessibilityLabel="Tambah 1 hari"
            disabled={busy || days >= MAX_DAYS}
            onPress={() => changeDays(days + 1)}
          />
        </View>
        <View style={styles.chipWrap}>
          {QUICK_DAYS.map((value) => (
            <FilterChip
              key={value}
              label={`${value} Hari`}
              active={days === value}
              onPress={() => changeDays(value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>Alasan Cepat</Text>
        <View style={styles.chipWrap}>
          {REASON_PRESETS.map((preset) => (
            <FilterChip
              key={preset.label}
              label={preset.label}
              active={reason === preset.reason}
              onPress={() => {
                if (busy) return;
                setReason(preset.reason);
                clearError();
              }}
            />
          ))}
        </View>
      </View>

      <TextField
        label="Alasan Suspend"
        value={reason}
        onChangeText={(text) => {
          setReason(text);
          clearError();
        }}
        placeholder="Tuliskan alasan suspend..."
        multiline
        maxLength={200}
        editable={!busy}
        helper={`${reason.length}/200 karakter. Alasan akan disimpan sebagai laporan.`}
      />

      <ModalActions>
        <Button
          title="Batal"
          variant="secondary"
          size="md"
          disabled={busy}
          onPress={onClose}
          style={styles.flex}
        />
        <Button
          title="Terapkan"
          size="md"
          icon="block-helper"
          loading={busy}
          onPress={submit}
          style={styles.flexPrimary}
        />
      </ModalActions>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexPrimary: { flex: 1.4 },

  group: { gap: 8 },
  groupLabel: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  daysBox: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daysValue: {
    ...typography.monoMd,
    fontSize: 15,
    color: colors.onSurface,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
