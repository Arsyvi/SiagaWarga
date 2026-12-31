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

import { api, ApiError, setUnauthorizedHandler, type RegisterPayload, type User } from '@/lib/api';
import { getStoredToken, setStoredToken } from '@/lib/storage';

type AuthContextValue = {
  token: string | null;
  user: User | null;
  /** true saat memulihkan sesi dari penyimpanan ketika aplikasi dibuka. */
  isLoading: boolean;
  /** true saat proses masuk/daftar sedang berjalan. */
  isSubmitting: boolean;
  bootError: string | null;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  applyUser: (user: User) => void;
  retryBoot: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [bootKey, setBootKey] = useState(0);
  const tokenRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearSession = useCallback(async () => {
    tokenRef.current = null;
    if (mountedRef.current) {
      setToken(null);
      setUser(null);
    }
    await setStoredToken(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Pulihkan sesi dari penyimpanan saat aplikasi dibuka (atau saat pengguna menekan "Coba Lagi").
  // Semua perubahan state terjadi setelah await.
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const stored = await getStoredToken();
      if (cancelled || !mountedRef.current) return;

      if (!stored) {
        setIsLoading(false);
        return;
      }

      try {
        const me = await api.me(stored);
        if (cancelled || !mountedRef.current) return;
        tokenRef.current = stored;
        setToken(stored);
        setUser(me);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await setStoredToken(null);
        } else if (!cancelled && mountedRef.current) {
          setBootError(
            error instanceof ApiError ? error.message : 'Gagal memuat data akun. Silakan coba lagi.',
          );
        }
      } finally {
        if (!cancelled && mountedRef.current) setIsLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [bootKey]);

  const login = useCallback(async (identifier: string, password: string) => {
    setIsSubmitting(true);
    try {
      const result = await api.login(identifier.trim(), password);
      await setStoredToken(result.token);
      tokenRef.current = result.token;
      if (mountedRef.current) {
        setBootError(null);
        setToken(result.token);
        setUser(result.user);
      }
    } finally {
      if (mountedRef.current) setIsSubmitting(false);
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setIsSubmitting(true);
    try {
      const result = await api.register(payload);
      await setStoredToken(result.token);
      tokenRef.current = result.token;
      if (mountedRef.current) {
        setBootError(null);
        setToken(result.token);
        setUser(result.user);
      }
    } finally {
      if (mountedRef.current) setIsSubmitting(false);
    }
  }, []);

  const logout = useCallback(async () => {
    const current = tokenRef.current;
    try {
      if (current) await api.logout(current);
    } catch {
      // Tetap keluar walau server tidak dapat dihubungi.
    }
    await clearSession();
    if (mountedRef.current) setBootError(null);
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const current = tokenRef.current;
    if (!current) return;
    try {
      const me = await api.me(current);
      if (mountedRef.current && tokenRef.current === current) setUser(me);
    } catch {
      // 401 sudah ditangani handler global; gangguan jaringan memakai data terakhir.
    }
  }, []);

  const applyUser = useCallback((next: User) => {
    setUser(next);
  }, []);

  const retryBoot = useCallback(() => {
    setBootError(null);
    setIsLoading(true);
    setBootKey((value) => value + 1);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      isLoading,
      isSubmitting,
      bootError,
      login,
      register,
      logout,
      refreshUser,
      applyUser,
      retryBoot,
    }),
    [
      token,
      user,
      isLoading,
      isSubmitting,
      bootError,
      login,
      register,
      logout,
      refreshUser,
      applyUser,
      retryBoot,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  return context;
}
