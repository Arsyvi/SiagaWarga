import { router } from 'expo-router';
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

const DEMO_PASSWORD = 'password';

const DEMO_ACCOUNTS: { role: string; tone: BadgeTone; phone: string; description: string }[] = [
  { role: 'Owner', tone: 'warning', phone: '081200000001', description: 'Budi Santoso • atur peran Admin' },
  { role: 'Admin', tone: 'info', phone: '081200000002', description: 'Siti Rahayu • suspend & data perumahan' },
  { role: 'Warga', tone: 'neutral', phone: '081200000003', description: 'Ahmad Fauzi • tombol darurat' },
];

export default function LoginScreen() {
  const { login, isSubmitting } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);

  const handleLogin = async (id: string = identifier, pass: string = password) => {
    setError(null);
    if (!id.trim()) {
      setError('Nomor HP atau email wajib diisi.');
      return;
    }
    if (!pass) {
      setError('Kata sandi wajib diisi.');
      return;
    }
    try {
      await login(id, pass);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal masuk. Silakan coba lagi.');
    }
  };

  const loginDemo = (phone: string) => {
    setIdentifier(phone);
    setPassword(DEMO_PASSWORD);
    void handleLogin(phone, DEMO_PASSWORD);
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
                  Masuk pakai Nomor HP atau email agar warga dan Pak RT langsung tahu siapa yang
                  butuh bantuan.
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              {error ? <Banner tone="danger" message={error} /> : null}

              <TextField
                label="Nomor HP atau Email"
                icon="card-account-details-outline"
                value={identifier}
                onChangeText={setIdentifier}
                placeholder="Contoh: 0812xxxxxxxx"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
                returnKeyType="next"
              />

              <TextField
                label="Password"
                icon="lock-outline"
                value={password}
                onChangeText={setPassword}
                placeholder="Masukkan password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                returnKeyType="done"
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
                <Text style={styles.trustText}>Sekali masuk tetap aktif di perangkat ini</Text>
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

            <Pressable
              onPress={() => router.push('/register')}
              style={styles.linkButton}
              accessibilityRole="button"
              accessibilityLabel="Daftar akun baru">
              <Text style={styles.linkMuted}>Belum punya akun? </Text>
              <Text style={styles.link}>Daftar di sini</Text>
            </Pressable>

            <Text style={styles.caption}>
              Terhubung dengan warga &amp; Linmas perumahan Anda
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
                  Ketuk salah satu akun untuk langsung masuk. Semua akun demo memakai password:{' '}
                  <Text style={styles.demoHintStrong}>password</Text>.
                </Text>
                {DEMO_ACCOUNTS.map((account) => (
                  <Pressable
                    key={account.phone}
                    onPress={() => loginDemo(account.phone)}
                    disabled={isSubmitting}
                    style={({ pressed }) => [
                      styles.demoButton,
                      pressed ? { backgroundColor: colors.surfaceContainerLow } : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Masuk sebagai ${account.role}`}>
                    <Badge label={account.role} tone={account.tone} />
                    <View style={styles.flex}>
                      <Text style={typography.monoMd}>{account.phone}</Text>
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
    alignItems: 'center',
    gap: 8,
  },
  trustText: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  footer: { gap: 8 },
  linkButton: {
    minHeight: 40,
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
  caption: {
    ...typography.labelSm,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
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
