import { StyleSheet } from 'react-native';

/**
 * Token desain SiagaWarga — mengikuti sistem desain Stitch "SiagaWarga Mobile Panic Button".
 * Permukaan hangat (blush), utama crimson, kartu putih bergaris rose lembut, sudut membulat.
 * Font: Space Grotesk (judul), Instrument Sans (isi), Space Mono (angka/label teknis).
 */
export const colors = {
  // Warna utama (Stitch: light-*)
  primary: '#B70011',
  primaryContainer: '#DC2626',
  onPrimary: '#FFFFFF',
  onPrimaryContainer: '#FFF6F5',
  primaryDark: '#8A000D',
  primarySoft: '#FFDAD6',
  primaryGhost: '#FFF0EE',

  secondary: '#904D00',
  secondaryContainer: '#FE932C',
  onSecondaryContainer: '#663500',
  secondarySoft: '#FEF3C7',

  tertiary: '#005E8D',
  tertiaryContainer: '#0078B2',
  onTertiaryContainer: '#F3F8FF',
  tertiarySoft: '#E0F2FE',

  // Keadaan darurat
  panic: '#B70011',
  panicDark: '#8A000D',
  panicSoft: '#FFDAD6',
  panicBorder: '#E6BDB8',

  danger: '#BA1A1A',
  dangerDark: '#93000A',
  dangerSoft: '#FFDAD6',
  dangerBorder: '#E6BDB8',

  success: '#15803D',
  successDark: '#14532D',
  successSoft: '#DCFCE7',
  successBorder: '#BBF7D0',

  warning: '#B45309',
  warningDark: '#78350F',
  warningSoft: '#FEF3C7',
  warningBorder: '#FDE68A',

  info: '#005E8D',
  infoSoft: '#E0F2FE',

  // Permukaan & teks
  background: '#FFF8F7',
  surface: '#FFFFFF',
  surfaceAlt: '#FFF0EE',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#FFF0EE',
  surfaceContainer: '#FFE9E6',
  surfaceContainerHigh: '#FFE2DE',
  surfaceContainerHighest: '#FBDBD7',
  surfaceVariant: '#FFDAD6',

  text: '#281715',
  onSurface: '#281715',
  onSurfaceVariant: '#5C403C',
  textSecondary: '#5C403C',
  textMuted: '#916F6B',
  onBackground: '#281715',
  textOnDark: '#FFFFFF',

  outline: '#916F6B',
  outlineVariant: '#E6BDB8',
  border: '#E6BDB8',
  borderLight: '#E6BDB8',
  disabled: '#C9A9A5',
  disabledSoft: '#FFE9E6',

  tabInactive: '#5C403C',
  overlay: 'rgba(63, 44, 41, 0.5)',
} as const;

export const fonts = {
  headline: 'SpaceGrotesk_700Bold',
  headlineSemi: 'SpaceGrotesk_600SemiBold',
  body: 'InstrumentSans_400Regular',
  bodySemi: 'InstrumentSans_600SemiBold',
  bodyBold: 'InstrumentSans_700Bold',
  mono: 'SpaceMono_700Bold',
} as const;

/** Skala jarak (gutter Stitch + alias lama). */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  page: 20,
  gutterXs: 4,
  gutterSm: 8,
  gutterMd: 16,
  gutterLg: 20,
  gutterXl: 24,
  section: 32,
} as const;

export const radius = {
  sm: 8,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const typography = StyleSheet.create({
  // Skala Stitch
  displayLgMobile: {
    fontFamily: fonts.headline,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: colors.text,
  },
  displayLg: {
    fontFamily: fonts.headline,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.75,
    color: colors.text,
  },
  headlineLgMobile: {
    fontFamily: fonts.headline,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.25,
    color: colors.text,
  },
  headlineMd: {
    fontFamily: fonts.headlineSemi,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
    color: colors.text,
  },
  titleLg: {
    fontFamily: fonts.bodySemi,
    fontSize: 18,
    lineHeight: 24,
    color: colors.text,
  },
  titleMd: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  bodyLg: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  bodyLgMedium: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  bodyLgBold: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  bodyMd: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  bodyMdMedium: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  bodyMdBold: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  labelLg: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
    color: colors.text,
  },
  labelMd: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.2,
    color: colors.text,
  },
  labelSm: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.text,
  },
  monoMd: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  monoSm: {
    fontFamily: fonts.mono,
    fontSize: 11,
    lineHeight: 15,
    color: colors.text,
  },

  // Alias lama agar layar lama tetap kompatibel
  display: {
    fontFamily: fonts.headline,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: colors.text,
  },
  title: {
    fontFamily: fonts.headline,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.25,
    color: colors.text,
  },
  heading: {
    fontFamily: fonts.headlineSemi,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  bodyMedium: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  bodyBold: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
    color: colors.text,
  },
  small: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  smallBold: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  tiny: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.textSecondary,
  },
  button: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  buttonSmall: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
  },
  buttonLarge: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.1,
  },
});

export const shadow = {
  card: {
    shadowColor: '#281715',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  raised: {
    shadowColor: '#281715',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  primary: {
    shadowColor: '#B70011',
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  brand: {
    shadowColor: '#B70011',
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
} as const;
