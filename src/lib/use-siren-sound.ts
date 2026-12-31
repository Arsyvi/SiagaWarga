import { createAudioPlayer, setAudioModeAsync, type AudioSource } from 'expo-audio';
import { useEffect } from 'react';
import { Platform } from 'react-native';

const SIREN_SOURCE = require('../../assets/sounds/sirine-darurat.wav') as AudioSource;

/**
 * Membunyikan suara sirine darurat berulang selama `active` bernilai true.
 * Dipakai saat panggilan darurat masuk dan saat sirine warga sendiri aktif.
 */
export function useSirenSound(active: boolean): void {
  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let player: ReturnType<typeof createAudioPlayer> | null = null;

    const releasePlayer = () => {
      if (!player) return;
      try {
        player.pause();
        player.release();
      } catch {
        // Abaikan kegagalan audio saat komponen sedang dibersihkan.
      }
      player = null;
    };

    const startPlayback = async () => {
      try {
        if (Platform.OS !== 'web') {
          await setAudioModeAsync({
            playsInSilentMode: true,
            interruptionMode: 'doNotMix',
          });
        }
        if (cancelled) return;

        player = createAudioPlayer(SIREN_SOURCE);
        player.loop = true;
        player.volume = 1;
        if (cancelled) {
          releasePlayer();
          return;
        }
        player.play();
      } catch {
        // Audio bersifat pelengkap: getaran dan tampilan darurat tetap berjalan.
      }
    };

    void startPlayback();

    return () => {
      cancelled = true;
      releasePlayer();
    };
  }, [active]);
}
