import type { ComponentProps } from 'react';
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import type { EmergencyCategory, Role } from '@/lib/api';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const CATEGORY_META: Record<
  EmergencyCategory,
  { label: string; shortLabel: string; icon: IconName; description: string }
> = {
  keamanan: {
    label: 'Keamanan',
    shortLabel: 'Keamanan',
    icon: 'shield-alert',
    description: 'Maling, perampokan, orang mencurigakan',
  },
  kebakaran: {
    label: 'Kebakaran',
    shortLabel: 'Kebakaran',
    icon: 'fire',
    description: 'Api, asap, atau ledakan',
  },
  medis: {
    label: 'Darurat Medis',
    shortLabel: 'Medis',
    icon: 'medical-bag',
    description: 'Sakit berat, kecelakaan, butuh ambulans',
  },
  lainnya: {
    label: 'Darurat Lain',
    shortLabel: 'Lainnya',
    icon: 'alert-circle-outline',
    description: 'Banjir, orang terjebak, dan lainnya',
  },
};

export const CATEGORY_ORDER: EmergencyCategory[] = ['keamanan', 'kebakaran', 'medis', 'lainnya'];

export const DEFAULT_PANIC_MESSAGES: Record<EmergencyCategory, string> = {
  keamanan: 'Tolong! Ada bahaya keamanan di rumah saya. Mohon segera datang!',
  kebakaran: 'Tolong! Terjadi kebakaran di rumah saya. Mohon segera bantu!',
  medis: 'Tolong! Ada keadaan darurat medis di rumah saya. Mohon segera bantu!',
  lainnya: 'Tolong! Saya butuh bantuan darurat. Mohon segera datang ke rumah saya!',
};

export const ROLE_META: Record<Role, { label: string; description: string }> = {
  owner: {
    label: 'Owner',
    description: 'Pemilik aplikasi. Dapat mengatur peran Ketua RT dan memakai semua fitur.',
  },
  admin: {
    label: 'Ketua RT',
    description:
      'Pengurus RT perumahan. Dapat menambah, melihat, mengubah, menghapus, dan mensuspend data warga.',
  },
  user: {
    label: 'Warga',
    description: 'Dapat memakai tombol darurat, menolong warga, dan melihat riwayat.',
  },
};

const BULAN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function wibParts(date: Date) {
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return {
    year: wib.getUTCFullYear(),
    month: wib.getUTCMonth(),
    day: wib.getUTCDate(),
    hour: wib.getUTCHours(),
    minute: wib.getUTCMinutes(),
  };
}

/** Contoh: "29 Des 2026, 14:05" */
export function formatDateTime(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '-';
  return `${date.getDate()} ${BULAN[date.getMonth()]} ${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function wibDayIndex(date: Date): number {
  return Math.floor((date.getTime() + 7 * 60 * 60 * 1000) / (24 * 60 * 60 * 1000));
}

/** Kunci tanggal WIB (YYYY-MM-DD) untuk mengelompokkan riwayat per hari. */
export function wibDayKey(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return 'unknown';
  const wib = wibParts(date);
  return `${wib.year}-${pad(wib.month + 1)}-${pad(wib.day)}`;
}

/**
 * Judul kelompok tanggal riwayat:
 * "Hari Ini", "Kemarin", "29 Desember" (atau dengan tahun bila beda tahun).
 */
export function formatDayHeading(
  value: string | null | undefined,
  now: Date = new Date(),
): string {
  const date = toDate(value);
  if (!date) return '-';
  const dayIndex = wibDayIndex(date);
  const todayIndex = wibDayIndex(now);
  if (dayIndex === todayIndex) return 'Hari Ini';
  if (dayIndex === todayIndex - 1) return 'Kemarin';
  const wib = wibParts(date);
  const nowWib = wibParts(now);
  const base = `${wib.day} ${BULAN_PANJANG[wib.month]}`;
  return wib.year === nowWib.year ? base : `${base} ${wib.year}`;
}

/** Contoh: "29 Des 2026" */
export function formatDate(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '-';
  return `${date.getDate()} ${BULAN[date.getMonth()]} ${date.getFullYear()}`;
}

/** Contoh: "29 Desember 2026" */
export function formatDateLong(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '-';
  return `${date.getDate()} ${BULAN_PANJANG[date.getMonth()]} ${date.getFullYear()}`;
}

/** Contoh: "29 Des 2026, 14:05 WIB" (selalu WIB untuk tampilan) */
export function formatDateTimeWib(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '-';
  const wib = wibParts(date);
  return `${wib.day} ${BULAN[wib.month]} ${wib.year}, ${pad(wib.hour)}:${pad(wib.minute)} WIB`;
}

/** Contoh: "14:05 WIB" */
export function formatTimeWib(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '-';
  const wib = wibParts(date);
  return `${pad(wib.hour)}:${pad(wib.minute)} WIB`;
}

/**
 * Waktu ringkas untuk kartu riwayat:
 * hari ini "14:05 WIB", kemarin "Kemarin • 22:18", lainnya "27 Des • 19:40".
 */
export function formatHistoryTime(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '-';
  const wib = wibParts(date);
  const clock = `${pad(wib.hour)}:${pad(wib.minute)}`;
  const dayIndex = Math.floor((date.getTime() + 7 * 60 * 60 * 1000) / (24 * 60 * 60 * 1000));
  const todayIndex = Math.floor((Date.now() + 7 * 60 * 60 * 1000) / (24 * 60 * 60 * 1000));
  if (dayIndex === todayIndex) return `${clock} WIB`;
  if (dayIndex === todayIndex - 1) return `Kemarin • ${clock}`;
  return `${wib.day} ${BULAN[wib.month]} • ${clock}`;
}

/** "Baru saja", "5 menit lalu", "2 jam lalu", "Kemarin", atau tanggal. */
export function timeAgo(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '-';
  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (diffSeconds < 45) return 'Baru saja';
  const minutes = Math.floor(diffSeconds / 60);
  if (minutes < 60) return `${Math.max(1, minutes)} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Kemarin';
  if (days < 7) return `${days} hari lalu`;
  return formatDate(value);
}

/** "00:18" atau "01:02:09" untuk durasi siaga aktif. */
export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

/** Sisa hari suspend (dibulatkan ke atas, minimal 0). */
export function remainingDays(value: string | null | undefined): number {
  const date = toDate(value);
  if (!date) return 0;
  const diff = date.getTime() - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

export function initialOf(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

/** Inisial dua huruf seperti desain Stitch: "Budi Santoso" -> "BS". */
export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
}

/** 081200000003 -> 0812-0000-0003 */
export function formatPhone(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 8) return phone ?? '-';
  return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
}

export function roleLabel(role: Role | undefined | null): string {
  if (!role) return 'Warga';
  return ROLE_META[role]?.label ?? 'Warga';
}

export function isStaffRole(role: Role | undefined | null): boolean {
  return role === 'admin' || role === 'owner';
}
