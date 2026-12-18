import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as auth from '../services/authService';
import { hasToken, setToken } from '../services/api';
import { storageKey } from '../config/gameConfig';

// Last known profile, only used to open the game while offline (the server stays the authority).
const USER_KEY = storageKey('user');
const cache = (u) => {
  try {
    u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
};
const cached = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
};

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hasToken());

  const refresh = useCallback(async () => {
    try {
      const u = await auth.me();
      cache(u);
      setUser(u);
      return u;
    } catch (e) {
      const last = e.status === 0 ? cached() : null;
      setUser(last);
      return last;
    }
  }, []);

  useEffect(() => {
    if (hasToken()) refresh().finally(() => setLoading(false));
    const expired = () => {
      setToken(null);
      cache(null);
      setUser(null);
    };
    window.addEventListener('auth:expired', expired);
    return () => window.removeEventListener('auth:expired', expired);
  }, [refresh]);

  const value = useMemo(
    () => ({
      user,
      loading,
      refresh,
      patchUser: (p) => setUser((u) => (u ? { ...u, ...p } : u)),
      login: async (e, p) => setUser(await auth.login(e, p)),
      register: async (n, e, p) => setUser(await auth.register(n, e, p)),
      logout: async () => {
        await auth.logout().catch(() => {});
        cache(null);
        setUser(null);
      },
    }),
    [user, loading, refresh]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
