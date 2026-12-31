import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/ui';
import { colors, fonts, shadow, typography } from '@/constants/theme';

/**
 * Layar pembuka sesuai desain Stitch "Pembukaan SiagaWarga":
 * logo berdenyut di tengah, label perumahan di atas, indikator progres di bawah.
 */
export function SplashView({ message = 'Menyiapkan jaringan siaga...' }: { message?: string }) {
  const [pulse] = useState(() => new Animated.Value(0));
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1900,
        easing: Easing.out(Easing.ease),
        useNativeDriver: false,
      }),
    );
    const progressLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]),
    );
    pulseLoop.start();
    progressLoop.start();
    return () => {
      pulseLoop.stop();
      progressLoop.stop();
    };
  }, [progress, pulse]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.22] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] });
  const fillOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.topTag}>
        <Text style={styles.topTagText}>MUTIARA GADING RIVIERA</Text>
      </View>

      <View style={styles.center}>
        <View style={styles.logoWrap}>
          <Animated.View
            style={[
              styles.pulseRing,
              { opacity: ringOpacity, transform: [{ scale: ringScale }] },
            ]}
          />
          <BrandLogo size={144} borderRadius={24} style={shadow.brand} />
        </View>

        <View style={styles.titleWrap}>
          <Text style={[typography.displayLgMobile, styles.brandTitle]}>SiagaWarga</Text>
          <Text style={styles.tagline}>Tombol Darurat &amp; Siaga Warga Perumahan</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { opacity: fillOpacity }]} />
        </View>
        <Text style={styles.caption}>{message}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    justifyContent: 'space-between',
    gap: 24,
  },
  topTag: {
    alignItems: 'center',
    paddingTop: 8,
  },
  topTagText: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  logoWrap: {
    width: 160,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  titleWrap: {
    alignItems: 'center',
    gap: 4,
  },
  brandTitle: {
    textAlign: 'center',
  },
  tagline: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: 10,
    paddingBottom: 16,
  },
  progressTrack: {
    width: 160,
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceContainerHigh,
    overflow: 'hidden',
  },
  progressFill: {
    width: '82%',
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  caption: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.25,
    color: colors.onSurfaceVariant,
  },
});
