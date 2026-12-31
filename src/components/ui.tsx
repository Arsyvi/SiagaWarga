import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, fonts, radius, shadow, typography } from '@/constants/theme';
import { initialsOf, type IconName } from '@/lib/format';

export type AppTextVariant = keyof typeof typography;

type AppTextProps = TextProps & {
  variant?: AppTextVariant;
  color?: string;
  center?: boolean;
};

export function AppText({ variant = 'body', color, center, style, ...rest }: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        typography[variant],
        color ? { color } : null,
        center ? styles.textCenter : null,
        style,
      ]}
    />
  );
}

/* ----------------------------------- Icon ---------------------------------- */

export function Icon({
  name,
  size = 20,
  color = colors.onSurface,
  style,
}: {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  return <MaterialCommunityIcons name={name} size={size} color={color} style={style} />;
}

/* --------------------------------- BrandLogo -------------------------------- */

const BRAND_LOGO = require('../../assets/images/logo-siagawarga.jpg') as ImageSourcePropType;

export function BrandLogo({
  size = 40,
  borderRadius,
  style,
}: {
  size?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const r = borderRadius ?? Math.round(size * 0.25);
  return (
    <View style={[{ width: size, height: size }, style]}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: r,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(183, 0, 17, 0.12)',
          backgroundColor: colors.surfaceContainerLow,
        }}>
        <Image source={BRAND_LOGO} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      </View>
    </View>
  );
}

/* ---------------------------------- Button --------------------------------- */

export type ButtonVariant =
  | 'primary'
  | 'danger'
  | 'panic'
  | 'success'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'dangerOutline'
  | 'warning';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

const BUTTON_PALETTE: Record<
  ButtonVariant,
  { bg: string; pressed: string; text: string; border?: string }
> = {
  primary: { bg: colors.primary, pressed: colors.primaryContainer, text: '#FFFFFF' },
  danger: { bg: colors.danger, pressed: colors.dangerDark, text: '#FFFFFF' },
  panic: { bg: colors.panic, pressed: colors.primaryContainer, text: '#FFFFFF' },
  success: { bg: colors.success, pressed: colors.successDark, text: '#FFFFFF' },
  outline: {
    bg: colors.surface,
    pressed: colors.surfaceContainerLow,
    text: colors.primary,
    border: colors.outlineVariant,
  },
  secondary: {
    bg: colors.surface,
    pressed: colors.surfaceContainerLow,
    text: colors.onSurface,
    border: colors.outlineVariant,
  },
  ghost: { bg: 'transparent', pressed: colors.surfaceContainerLow, text: colors.primary },
  dangerOutline: {
    bg: colors.dangerSoft,
    pressed: '#FFC9C4',
    text: colors.dangerDark,
  },
  warning: {
    bg: colors.warningSoft,
    pressed: '#FDE68A',
    text: colors.warningDark,
  },
};

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  style,
  testID,
  accessibilityLabel,
}: ButtonProps) {
  const palette = BUTTON_PALETTE[variant];
  const isDisabled = disabled || loading;
  const iconSize = size === 'xl' ? 22 : size === 'sm' ? 16 : 18;
  const textStyle =
    size === 'sm'
      ? typography.buttonSmall
      : size === 'xl'
        ? typography.buttonLarge
        : typography.button;
  const elevated =
    (size === 'lg' || size === 'xl') &&
    (variant === 'primary' || variant === 'panic' || variant === 'danger' || variant === 'success');

  return (
    <Pressable
      testID={testID}
      onPress={() => {
        if (!isDisabled) onPress();
      }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.buttonBase,
        size === 'xl'
          ? styles.buttonXl
          : size === 'lg'
            ? styles.buttonLg
            : size === 'md'
              ? styles.buttonMd
              : styles.buttonSm,
        {
          backgroundColor: pressed ? palette.pressed : palette.bg,
          borderColor: palette.border ?? 'transparent',
          borderWidth: palette.border ? 1 : 0,
        },
        elevated
          ? { ...shadow.primary, shadowColor: variant === 'success' ? colors.success : colors.primary }
          : null,
        isDisabled ? styles.buttonDisabled : null,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.text} size="small" />
      ) : icon ? (
        <Icon name={icon} size={iconSize} color={palette.text} />
      ) : null}
      <Text style={[textStyle, { color: palette.text }, styles.buttonText]}>{title}</Text>
      {iconRight && !loading ? <Icon name={iconRight} size={iconSize} color={palette.text} /> : null}
    </Pressable>
  );
}

/* --------------------------------- IconButton ------------------------------- */

export type IconButtonTone =
  | 'default'
  | 'soft'
  | 'elevated'
  | 'danger'
  | 'warning'
  | 'primary'
  | 'success'
  | 'ghost';

const ICON_BUTTON_PALETTE: Record<
  IconButtonTone,
  { bg: string; border?: string; icon: string }
> = {
  default: { bg: colors.surface, border: colors.outlineVariant, icon: colors.onSurface },
  soft: { bg: colors.surfaceContainerLow, border: colors.outlineVariant, icon: colors.onSurface },
  elevated: { bg: colors.surfaceContainerHigh, icon: colors.onSurface },
  danger: { bg: colors.dangerSoft, icon: colors.dangerDark },
  warning: { bg: colors.warningSoft, icon: colors.warningDark },
  primary: { bg: colors.primary, icon: '#FFFFFF' },
  success: { bg: colors.successSoft, icon: colors.successDark },
  ghost: { bg: 'transparent', icon: colors.primary },
};

export function IconButton({
  icon,
  onPress,
  tone = 'default',
  size = 40,
  iconSize,
  accessibilityLabel,
  disabled = false,
  testID,
  style,
}: {
  icon: IconName;
  onPress: () => void;
  tone?: IconButtonTone;
  size?: number;
  iconSize?: number;
  accessibilityLabel: string;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = ICON_BUTTON_PALETTE[tone];
  return (
    <Pressable
      testID={testID}
      onPress={() => {
        if (!disabled) onPress();
      }}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.bg,
          borderWidth: palette.border ? 1 : 0,
          borderColor: palette.border ?? 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.45 : pressed ? 0.78 : 1,
        },
        style,
      ]}>
      <Icon name={icon} size={iconSize ?? Math.round(size * 0.5)} color={palette.icon} />
    </Pressable>
  );
}

/* ----------------------------------- Card ---------------------------------- */

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

export function Card({ children, style, onPress, accessibilityLabel, testID }: CardProps) {
  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null, style]}>
        {children}
      </Pressable>
    );
  }
  return (
    <View testID={testID} style={[styles.card, style]}>
      {children}
    </View>
  );
}

/* ---------------------------------- Badge ---------------------------------- */

export type BadgeTone = 'danger' | 'success' | 'warning' | 'info' | 'neutral' | 'primary';

const BADGE_PALETTE: Record<BadgeTone, { bg: string; text: string }> = {
  danger: { bg: colors.dangerSoft, text: colors.dangerDark },
  success: { bg: colors.successSoft, text: colors.successDark },
  warning: { bg: colors.warningSoft, text: colors.warningDark },
  info: { bg: colors.tertiary, text: '#FFFFFF' },
  neutral: { bg: colors.surfaceContainerHigh, text: colors.onSurface },
  primary: { bg: colors.primary, text: '#FFFFFF' },
};

export function Badge({
  label,
  tone = 'neutral',
  icon,
  dot,
  mono = false,
  style,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
  /** Warna titik kecil di depan label (mis. merah untuk SIAGA AKTIF). */
  dot?: string;
  mono?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = BADGE_PALETTE[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      {dot ? <View style={[styles.badgeDot, { backgroundColor: dot }]} /> : null}
      {icon ? <Icon name={icon} size={13} color={palette.text} /> : null}
      <Text style={[mono ? styles.badgeMono : styles.badgeText, { color: palette.text }]}>
        {label}
      </Text>
    </View>
  );
}

/* ---------------------------------- Banner --------------------------------- */

export type BannerTone = 'danger' | 'warning' | 'success' | 'info';

const BANNER_PALETTE: Record<
  BannerTone,
  { bg: string; border: string; text: string; icon: IconName }
> = {
  danger: {
    bg: colors.dangerSoft,
    border: colors.outlineVariant,
    text: colors.dangerDark,
    icon: 'alert-circle',
  },
  warning: {
    bg: colors.warningSoft,
    border: colors.outlineVariant,
    text: colors.warningDark,
    icon: 'bullhorn',
  },
  success: {
    bg: colors.successSoft,
    border: colors.outlineVariant,
    text: colors.successDark,
    icon: 'check-circle',
  },
  info: {
    bg: colors.tertiarySoft,
    border: colors.outlineVariant,
    text: colors.tertiary,
    icon: 'information',
  },
};

export function Banner({
  tone = 'info',
  title,
  message,
  icon,
  action,
  style,
}: {
  tone?: BannerTone;
  title?: string;
  message: string;
  icon?: IconName;
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = BANNER_PALETTE[tone];
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}>
      <Icon
        name={icon ?? palette.icon}
        size={22}
        color={palette.text}
        style={styles.bannerIcon}
      />
      <View style={styles.bannerBody}>
        {title ? (
          <Text style={[typography.bodyMdMedium, { color: palette.text }]}>{title}</Text>
        ) : null}
        <Text style={[typography.bodyMd, { color: palette.text }]}>{message}</Text>
        {action ? <View style={styles.bannerAction}>{action}</View> : null}
      </View>
    </View>
  );
}

/* --------------------------------- TextField -------------------------------- */

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string | null;
  helper?: string;
  icon?: IconName;
  mono?: boolean;
  right?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export function TextField({
  label,
  error,
  helper,
  icon,
  mono = false,
  right,
  containerStyle,
  inputStyle,
  multiline,
  editable = true,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.fieldContainer, containerStyle]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View
        style={[
          styles.fieldBox,
          multiline ? styles.fieldBoxMultiline : null,
          focused ? styles.fieldBoxFocused : null,
          error ? styles.fieldBoxError : null,
          !editable ? styles.fieldBoxDisabled : null,
        ]}>
        {icon ? (
          <Icon
            name={icon}
            size={20}
            color={focused ? colors.primary : colors.onSurfaceVariant}
            style={multiline ? styles.fieldIconMultiline : styles.fieldIcon}
          />
        ) : null}
        <TextInput
          {...rest}
          multiline={multiline}
          editable={editable}
          placeholderTextColor={colors.textMuted}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.fieldInput,
            icon ? styles.fieldInputWithIcon : null,
            mono ? styles.fieldInputMono : null,
            multiline ? styles.fieldInputMultiline : null,
            inputStyle,
          ]}
        />
        {right ? <View style={styles.fieldRight}>{right}</View> : null}
      </View>
      {error ? (
        <Text style={styles.fieldError}>{error}</Text>
      ) : helper ? (
        <Text style={styles.fieldHelper}>{helper}</Text>
      ) : null}
    </View>
  );
}

export function PasswordToggle({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      hitSlop={8}
      style={styles.eyeButton}
      accessibilityRole="button"
      accessibilityLabel={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
      <Icon
        name={visible ? 'eye-off-outline' : 'eye-outline'}
        size={22}
        color={colors.onSurfaceVariant}
      />
    </Pressable>
  );
}

/* -------------------------------- SearchField ------------------------------- */

export function SearchField({
  value,
  onChangeText,
  placeholder,
  style,
  testID,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View style={[styles.searchBox, style]}>
      <Icon name="magnify" size={20} color={colors.onSurfaceVariant} />
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={styles.searchInput}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel={placeholder}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={8}
          style={styles.searchClear}
          accessibilityRole="button"
          accessibilityLabel="Hapus pencarian">
          <Icon name="close-circle" size={18} color={colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );
}

/* -------------------------------- Segmented -------------------------------- */

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segmented, style]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.segmentItem,
              active ? styles.segmentItemActive : null,
              pressed ? { opacity: 0.85 } : null,
            ]}>
            <Text
              numberOfLines={1}
              style={[styles.segmentText, active ? styles.segmentTextActive : null]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* --------------------------------- AppModal -------------------------------- */

export function AppModal({
  visible,
  onClose,
  title,
  subtitle,
  children,
  dismissible = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  dismissible?: boolean;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (dismissible) onClose();
      }}>
      <KeyboardAvoidingView
        style={styles.modalRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}>
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (dismissible) onClose();
          }}
          accessibilityRole="button"
          accessibilityLabel="Tutup"
        />
        <View style={styles.modalDialog}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {title ? <Text style={typography.headlineMd}>{title}</Text> : null}
              {subtitle ? (
                <Text style={[typography.bodyMd, styles.modalSubtitle]}>{subtitle}</Text>
              ) : null}
            </View>
            {dismissible ? (
              <IconButton
                icon="close"
                onPress={onClose}
                size={36}
                iconSize={18}
                tone="soft"
                accessibilityLabel="Tutup dialog"
              />
            ) : null}
          </View>
          <ScrollView
            keyboardShouldPersistTaps="always"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalContent}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ModalActions({ children }: { children: ReactNode }) {
  return <View style={styles.modalActions}>{children}</View>;
}

/* ---------------------------------- Screen --------------------------------- */

export function Screen({
  children,
  edges = ['top', 'left', 'right'],
  style,
}: {
  children: ReactNode;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView edges={edges} style={[styles.screen, style]}>
      {children}
    </SafeAreaView>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
  leading,
  style,
}: {
  title: string;
  subtitle?: string;
  /** undefined = tombol kembali bawaan, null = tanpa tombol kembali. */
  onBack?: (() => void) | null;
  right?: ReactNode;
  leading?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const handleBack =
    onBack ??
    (() => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    });

  return (
    <View style={[styles.headerRow, style]}>
      {leading ? (
        leading
      ) : onBack !== null ? (
        <IconButton
          icon="arrow-left"
          onPress={handleBack}
          size={40}
          iconSize={20}
          accessibilityLabel="Kembali"
        />
      ) : null}
      <View style={styles.headerText}>
        <Text style={typography.headlineMd} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

/* ---------------------------------- Footer --------------------------------- */

export function ScreenFooter({
  icon = 'map-marker',
  text,
  right,
  rightColor = colors.tertiary,
  style,
}: {
  icon?: IconName;
  text: string;
  right?: string;
  rightColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.footer, style]}>
      <View style={styles.footerLeft}>
        <Icon name={icon} size={17} color={colors.onSurfaceVariant} />
        <Text style={styles.footerText} numberOfLines={1}>
          {text}
        </Text>
      </View>
      {right ? (
        <Text style={[styles.footerRight, { color: rightColor }]} numberOfLines={1}>
          {right}
        </Text>
      ) : null}
    </View>
  );
}

/* ---------------------------------- Misc ----------------------------------- */

export function Avatar({
  name,
  size = 44,
  tone = 'primary',
}: {
  name: string;
  size?: number;
  tone?: 'primary' | 'danger' | 'neutral' | 'success' | 'warning';
}) {
  const palette = {
    primary: { bg: colors.primary, fg: '#FFFFFF' },
    danger: { bg: colors.dangerSoft, fg: colors.dangerDark },
    neutral: { bg: colors.surfaceContainerHigh, fg: colors.onSurface },
    success: { bg: colors.successSoft, fg: colors.successDark },
    warning: { bg: colors.warningSoft, fg: colors.warningDark },
  }[tone];

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: palette.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text
        style={{
          fontFamily: fonts.headlineSemi,
          fontSize: Math.round(size * 0.36),
          color: palette.fg,
          letterSpacing: -0.2,
        }}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}

export function FilterChip({
  label,
  active,
  onPress,
  icon,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: IconName;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active ? styles.chipActive : null,
        pressed ? { opacity: 0.82 } : null,
      ]}>
      {icon ? (
        <Icon name={icon} size={15} color={active ? '#FFFFFF' : colors.onSurfaceVariant} />
      ) : null}
      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({
  title,
  subtitle,
  style,
}: {
  title: string;
  subtitle?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 2 }, style]}>
      <Text style={typography.titleMd}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function LoadingView({ message = 'Memuat...' }: { message?: string }) {
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[typography.bodyMd, { marginTop: 10, color: colors.onSurfaceVariant }]}>
        {message}
      </Text>
    </View>
  );
}

export function EmptyState({
  icon = 'history',
  title,
  message,
}: {
  icon?: IconName;
  title: string;
  message?: string;
}) {
  return (
    <View style={styles.emptyBox}>
      <Icon name={icon} size={30} color={colors.onSurfaceVariant} />
      <Text style={[typography.titleMd, { textAlign: 'center', marginTop: 8 }]}>{title}</Text>
      {message ? (
        <Text style={[typography.bodyMd, styles.emptyMessage]}>{message}</Text>
      ) : null}
    </View>
  );
}

export function InfoRow({
  icon,
  label,
  value,
  mono = false,
}: {
  icon: IconName;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <View style={styles.infoRow}>
      <Icon name={icon} size={18} color={colors.textMuted} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[typography.labelSm, { color: colors.onSurfaceVariant }]}>{label}</Text>
        <Text style={[mono ? typography.monoMd : typography.bodyMd, { marginTop: 2 }]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

export function StatTile({
  value,
  label,
  tone = 'primary',
}: {
  value: string | number;
  label: string;
  tone?: 'primary' | 'danger' | 'warning' | 'success' | 'neutral';
}) {
  const textColor = {
    primary: colors.primary,
    danger: colors.danger,
    warning: colors.warning,
    success: colors.success,
    neutral: colors.text,
  }[tone];

  return (
    <View style={styles.statTile}>
      <Text style={[styles.statValue, { color: textColor }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** Gaya konten ScrollView untuk layar formulir & konten. */
export const scrollContentStyle = {
  paddingHorizontal: 20,
  paddingTop: 8,
  paddingBottom: 24,
  gap: 16,
} as const;

export const styles = StyleSheet.create({
  textCenter: { textAlign: 'center' },

  buttonBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.pill,
  },
  buttonSm: { minHeight: 40, paddingHorizontal: 14, paddingVertical: 6 },
  buttonMd: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 10 },
  buttonLg: { minHeight: 56, paddingHorizontal: 20, paddingVertical: 12 },
  buttonXl: { minHeight: 64, paddingHorizontal: 22, paddingVertical: 14 },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { textAlign: 'center', flexShrink: 1 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    ...shadow.card,
  },
  cardPressed: { backgroundColor: colors.surfaceContainerLow },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgeText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
  },
  badgeMono: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 16,
  },
  badgeDot: { width: 8, height: 8, borderRadius: 4 },

  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  bannerIcon: { marginTop: 1 },
  bannerBody: { flex: 1, gap: 2, minWidth: 0 },
  bannerAction: { marginTop: 8 },

  fieldContainer: { gap: 6 },
  fieldLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.2,
    color: colors.onSurfaceVariant,
  },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    minHeight: 56,
  },
  fieldBoxMultiline: { alignItems: 'flex-start' },
  fieldBoxFocused: { borderColor: colors.primary, backgroundColor: colors.surface },
  fieldBoxError: { borderColor: colors.danger },
  fieldBoxDisabled: { backgroundColor: colors.surfaceContainer, opacity: 0.85 },
  fieldIcon: { marginLeft: 14 },
  fieldIconMultiline: { marginLeft: 14, marginTop: 16 },
  fieldInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 54,
  },
  fieldInputWithIcon: { paddingLeft: 10 },
  fieldInputMono: { fontFamily: fonts.mono, fontSize: 15 },
  fieldInputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  fieldRight: { paddingRight: 6 },
  fieldError: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    color: colors.danger,
  },
  fieldHelper: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onSurfaceVariant,
  },
  eyeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    minHeight: 48,
    paddingLeft: 14,
    paddingRight: 6,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  searchClear: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentItemActive: { backgroundColor: colors.primary },
  segmentText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.onSurfaceVariant,
  },
  segmentTextActive: { color: '#FFFFFF' },

  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.overlay,
  },
  modalDialog: {
    width: '100%',
    maxWidth: 350,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 20,
    ...shadow.raised,
    elevation: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  modalSubtitle: { color: colors.onSurfaceVariant, marginTop: 2 },
  modalContent: { gap: 16, paddingTop: 16, paddingBottom: 2 },
  modalActions: { flexDirection: 'row', gap: 8, marginTop: 4 },

  screen: { flex: 1, backgroundColor: colors.background },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerText: { flex: 1, minWidth: 0 },
  headerSubtitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  headerRight: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
    backgroundColor: colors.background,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  footerText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
    flexShrink: 1,
  },
  footerRight: {
    fontFamily: fonts.mono,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.2,
  },

  chip: {
    minHeight: 36,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.onSurfaceVariant,
  },
  chipTextActive: { color: '#FFFFFF' },

  sectionSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },

  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  emptyMessage: {
    textAlign: 'center',
    marginTop: 4,
    color: colors.onSurfaceVariant,
  },

  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  statTile: {
    flex: 1,
    minHeight: 84,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    ...shadow.card,
  },
  statValue: {
    fontFamily: fonts.headline,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.25,
  },
  statLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
});
