import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);

    apiRequest('/auth/me', { token, signal: controller.signal })
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        if (active) {
          setStoredToken(null);
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [token]);

  const saveSession = useCallback((nextToken, nextUser) => {
    setStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password },
        token: null,
      });
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession]
  );

  const loginWithGoogle = useCallback(
    async ({ credential }) => {
      const data = await apiRequest('/auth/google', {
        method: 'POST',
        body: { credential },
        token: null,
      });
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession]
  );

  const register = useCallback(
    async ({ name, email, password, role }) => {
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: { name, email, password, role },
        token: null,
      });
      // If email verification is required, do not save a session token yet
      if (data.token) {
        saveSession(data.token, data.user);
      }
      return data;
    },
    [saveSession]
  );

  const resendVerification = useCallback(async ({ email }) => {
    return apiRequest('/auth/resend-verification', {
      method: 'POST',
      body: { email },
      token: null,
    });
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      loginWithGoogle,
      register,
      resendVerification,
      logout,
    }),
    [user, token, loading, login, loginWithGoogle, register, resendVerification, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
