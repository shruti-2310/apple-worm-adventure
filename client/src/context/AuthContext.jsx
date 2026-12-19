import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as auth from '../services/authService';
import { hasToken, setToken } from '../services/api';
import { storageKey } from '../config/gameConfig';

// Last known profile. It opens the game instantly on a refresh and while offline; the server stays the authority
// (every request is still checked there, and the real profile replaces this copy a moment later).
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
  const [user, setUser] = useState(() => (hasToken() ? cached() : null));
  const [loading, setLoading] = useState(() => hasToken() && !cached());

  const refresh = useCallback(async () => {
    try {
      const u = await auth.me();
      cache(u);
      setUser(u);
      return u;
    } catch (e) {
      // Only a rejected login (401) signs the player out. A slow or unreachable server keeps the last known profile.
      const last = e.status === 401 ? null : cached();
      setUser((prev) => (e.status === 401 ? null : prev || last));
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
      login: async (e, p) => { const u = await auth.login(e, p); cache(u); setUser(u); },
      register: async (n, e, p) => { const u = await auth.register(n, e, p); cache(u); setUser(u); },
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
