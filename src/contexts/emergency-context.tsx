import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/contexts/auth-context';
import { api, type Emergency } from '@/lib/api';

const POLL_INTERVAL_MS = 5000;
/** Panggilan yang baru dibuat dalam rentang ini tetap dibunyikan saat aplikasi baru dibuka. */
const FRESH_EMERGENCY_MS = 90_000;

type EmergencyContextValue = {
  activeEmergencies: Emergency[];
  ownActive: Emergency | null;
  otherActives: Emergency[];
  /** Panggilan darurat baru dari warga lain yang perlu ditampilkan layar penuh. */
  incoming: Emergency | null;
  dismissIncoming: () => void;
  refreshActive: () => Promise<void>;
  loadingActive: boolean;
};

const EmergencyContext = createContext<EmergencyContextValue | null>(null);

function isFresh(emergency: Emergency): boolean {
  const triggered = new Date(emergency.triggered_at).getTime();
  return !Number.isNaN(triggered) && Date.now() - triggered < FRESH_EMERGENCY_MS;
}

export function EmergencyProvider({ children }: PropsWithChildren) {
  const { token } = useAuth();
  const [activeEmergencies, setActiveEmergencies] = useState<Emergency[]>([]);
  const [queue, setQueue] = useState<Emergency[]>([]);
  const [loadingActive, setLoadingActive] = useState(true);

  const knownIdsRef = useRef<Set<number>>(new Set());
  const handledIdsRef = useRef<Set<number>>(new Set());
  const initializedRef = useRef(false);
  // Nomor urut permintaan agar respons polling lama tidak menimpa data yang lebih baru.
  const requestSeqRef = useRef(0);

  const applyActive = useCallback((list: Emergency[]) => {
    setActiveEmergencies(list);
    const activeIds = new Set(list.map((item) => item.id));

    const enqueue = (items: Emergency[]) => {
      if (items.length === 0) return;
      items.forEach((item) => handledIdsRef.current.add(item.id));
      setQueue((current) => {
        const additions = items.filter((item) => !current.some((queued) => queued.id === item.id));
        return additions.length ? [...current, ...additions] : current;
      });
    };

    if (!initializedRef.current) {
      // Pemuatan pertama: jangan bunyikan alarm untuk panggilan lama,
      // tetapi panggilan yang baru saja terjadi tetap ditampilkan.
      initializedRef.current = true;
      list.forEach((item) => knownIdsRef.current.add(item.id));
      enqueue(
        list.filter(
          (item) =>
            !item.is_mine && !handledIdsRef.current.has(item.id) && isFresh(item),
        ),
      );
    } else {
      const fresh = list.filter(
        (item) =>
          !item.is_mine &&
          !knownIdsRef.current.has(item.id) &&
          !handledIdsRef.current.has(item.id),
      );
      list.forEach((item) => knownIdsRef.current.add(item.id));
      enqueue(fresh);
    }

    // Hapus dari antrean jika panggilan sudah selesai.
    setQueue((current) => current.filter((item) => activeIds.has(item.id)));
  }, []);

  const fetchActive = useCallback(async () => {
    if (!token) return;
    const seq = ++requestSeqRef.current;
    try {
      const list = await api.getActiveEmergencies(token);
      if (seq !== requestSeqRef.current) return;
      applyActive(list);
      setLoadingActive(false);
    } catch {
      // Polling bersifat best-effort; gangguan jaringan tidak perlu mengganggu layar.
      if (seq === requestSeqRef.current) setLoadingActive(false);
    }
  }, [token, applyActive]);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // Keadaan awal (antrean kosong, loading) sudah benar saat provider dipasang untuk sesi baru.
    initializedRef.current = false;
    knownIdsRef.current = new Set();
    handledIdsRef.current = new Set();

    const poll = async () => {
      if (cancelled) return;
      await fetchActive();
      if (!cancelled) {
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };

    void poll();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || cancelled) return;
      if (timer) clearTimeout(timer);
      void poll();
    });

    return () => {
      cancelled = true;
      // Batalkan respons yang masih dalam perjalanan dari sesi sebelumnya.
      requestSeqRef.current += 1;
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }, [token, fetchActive]);

  const refreshActive = fetchActive;

  const dismissIncoming = useCallback(() => {
    setQueue((current) => {
      const [first, ...rest] = current;
      if (first) handledIdsRef.current.add(first.id);
      return rest;
    });
  }, []);

  const value = useMemo<EmergencyContextValue>(() => {
    const ownActive = activeEmergencies.find((item) => item.is_mine) ?? null;
    const otherActives = activeEmergencies.filter((item) => !item.is_mine);
    return {
      activeEmergencies,
      ownActive,
      otherActives,
      incoming: queue[0] ?? null,
      dismissIncoming,
      refreshActive,
      loadingActive,
    };
  }, [activeEmergencies, queue, dismissIncoming, refreshActive, loadingActive]);

  return <EmergencyContext.Provider value={value}>{children}</EmergencyContext.Provider>;
}

export function useEmergencies(): EmergencyContextValue {
  const context = useContext(EmergencyContext);
  if (!context) throw new Error('useEmergencies harus dipakai di dalam EmergencyProvider.');
  return context;
}
