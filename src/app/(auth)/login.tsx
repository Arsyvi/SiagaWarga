import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Badge,
  Banner,
  BrandLogo,
  Button,
  Icon,
  PasswordToggle,
  TextField,
  type BadgeTone,
} from '@/components/ui';
import { colors, radius, shadow, typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { ApiError } from '@/lib/api';

const DEMO_ACCOUNTS: { role: string; tone: BadgeTone; nik: string; description: string }[] = [
  {
    role: 'Owner',
    tone: 'warning',
    nik: '3273010101700001',
    description: 'Budi Santoso • pemilik aplikasi, atur Ketua RT',
  },
  {
    role: 'Ketua RT',
    tone: 'info',
    nik: '3273010201750002',
    description: 'Siti Rahayu • kelola, suspend & hapus data warga',
  },
  {
    role: 'Warga',
    tone: 'neutral',
    nik: '3273010301800003',
    description: 'Ahmad Fauzi • tombol darurat',
  },
];

export default function LoginScreen() {
  const { login, isSubmitting } = useAuth();
  const [nik, setNik] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);

  const handleLogin = async (inputNik: string = nik, pass: string = password) => {
    setError(null);
    const trimmedNik = inputNik.trim();
    if (!trimmedNik) {
      setError('NIK wajib diisi.');
      return;
    }
    if (!/^\d{16}$/.test(trimmedNik)) {
      setError('NIK harus 16 digit angka.');
      return;
    }
    if (!pass) {
      setError('Kata sandi wajib diisi.');
      return;
    }
    try {
      await login(trimmedNik, pass);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal masuk. Silakan coba lagi.');
    }
  };

  const loginDemo = (demoNik: string) => {
    setNik(demoNik);
    setPassword(demoNik);
    void handleLogin(demoNik, demoNik);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.main}>
            <View style={styles.header}>
              <BrandLogo size={64} borderRadius={24} style={shadow.brand} />
              <View style={styles.headerText}>
                <Text style={typography.displayLgMobile}>Masuk ke SiagaWarga</Text>
                <Text style={styles.lead}>
                  Masuk dengan NIK Anda. Data warga sudah tersedia dari Ketua RT perumahan, jadi
                  Anda bisa langsung masuk tanpa mendaftar.
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              {error ? <Banner tone="danger" message={error} /> : null}

              <TextField
                label="NIK"
                icon="card-account-details-outline"
                value={nik}
                onChangeText={(text) => {
                  setNik(text.replace(/\D/g, '').slice(0, 16));
                  if (error) setError(null);
                }}
                placeholder="Masukkan 16 digit NIK"
                keyboardType="number-pad"
                maxLength={16}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
                returnKeyType="next"
                testID="login-nik"
              />

              <TextField
                label="Kata Sandi"
                icon="lock-outline"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (error) setError(null);
                }}
                placeholder="Masukkan kata sandi"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                returnKeyType="done"
                testID="login-password"
                onSubmitEditing={() => {
                  void handleLogin();
                }}
                right={
                  <PasswordToggle
                    visible={showPassword}
                    onToggle={() => setShowPassword((value) => !value)}
                  />
                }
              />

              <View style={styles.trustRow}>
                <Icon name="shield-check" size={18} color={colors.success} />
                <Text style={styles.trustText}>
                  Kata sandi awal sama dengan NIK. Ganti di menu Akun setelah masuk.
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <Button
              title="Masuk & Lanjutkan"
              iconRight="arrow-right"
              size="lg"
              loading={isSubmitting}
              onPress={() => {
                void handleLogin();
              }}
            />

            <Text style={styles.caption}>
              Data warga dikelola Ketua RT perumahan • Terhubung dengan warga sekitar
            </Text>

            <Pressable
              onPress={() => setShowDemo((value) => !value)}
              style={styles.demoToggle}
              accessibilityRole="button"
              accessibilityState={{ expanded: showDemo }}
              accessibilityLabel="Coba akun demo">
              <Icon name="account-multiple-outline" size={16} color={colors.tertiary} />
              <Text style={styles.demoToggleText}>
                {showDemo ? 'Sembunyikan akun demo' : 'Coba akun demo'}
              </Text>
              <Icon
                name={showDemo ? 'chevron-down' : 'chevron-right'}
                size={16}
                color={colors.tertiary}
              />
            </Pressable>

            {showDemo ? (
              <View style={styles.demoList}>
                <Text style={styles.demoHint}>
                  Ketuk salah satu akun untuk langsung masuk. Kata sandi awal setiap akun demo
                  sama dengan NIK:{' '}
                  <Text style={styles.demoHintStrong}>NIK = kata sandi</Text>.
                </Text>
                {DEMO_ACCOUNTS.map((account) => (
                  <Pressable
                    key={account.nik}
                    onPress={() => loginDemo(account.nik)}
                    disabled={isSubmitting}
                    style={({ pressed }) => [
                      styles.demoButton,
                      pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Masuk sebagai ${account.role}`}>
                    <Badge label={account.role} tone={account.tone} />
                    <View style={styles.flex}>
                      <Text style={typography.monoMd}>{account.nik}</Text>
                      <Text style={styles.demoDescription}>{account.description}</Text>
                    </View>
                    <Icon name="chevron-right" size={20} color={colors.primary} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1, minWidth: 0 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
    gap: 24,
    justifyContent: 'space-between',
  },
  main: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 24,
  },
  header: { gap: 16 },
  headerText: { gap: 4 },
  lead: {
    ...typography.bodyLg,
    color: colors.onSurfaceVariant,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 20,
    gap: 16,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  trustText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  footer: { gap: 8 },
  caption: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 18,
  },
  demoToggle: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  demoToggleText: {
    ...typography.labelSm,
    color: colors.tertiary,
  },
  demoList: { gap: 8, marginTop: 4 },
  demoHint: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    lineHeight: 18,
  },
  demoHintStrong: {
    color: colors.onSurface,
  },
  demoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  demoDescription: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    fontSize: 13,
    lineHeight: 18,
  },
});
