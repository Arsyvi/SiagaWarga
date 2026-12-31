import { Stack } from 'expo-router';

import { colors } from '@/constants/theme';

export const unstable_settings = {
  anchor: 'index',
};

/**
 * Navigasi utama mengikuti desain Stitch: tanpa bilah tab bawah.
 * Beranda terhubung ke Riwayat (tombol header) dan Akun (avatar);
 * Akun terhubung ke Panel Ketua RT / Panel Owner; setiap layar punya tombol kembali.
 */
export default function MainLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    />
  );
}
