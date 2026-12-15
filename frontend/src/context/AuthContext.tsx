import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { authLogin, authLogout, authMe } from '../api/generated/api';
import type { AuthenticatedUserDto } from '../api/generated/models';
import { clearAuthToken, getAuthToken, setAuthToken } from '../api/http-client';

type AuthStatus = 'loading' | 'anonymous' | 'authenticated';

interface AuthContextValue {
  user: AuthenticatedUserDto | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUserDto | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    let active = true;

    const hydrate = async (): Promise<void> => {
      if (!getAuthToken()) {
        if (active) setStatus('anonymous');
        return;
      }

      try {
        const response = await authMe();
        if (!active) return;
        if (response.status === 200) {
          setUser(response.data);
          setStatus('authenticated');
        } else {
          clearAuthToken();
          setStatus('anonymous');
        }
      } catch {
        if (!active) return;
        clearAuthToken();
        setStatus('anonymous');
      }
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<void> => {
    const response = await authLogin({ email, password });
    if (response.status !== 200) {
      throw new Error(response.data.detail ?? response.data.title ?? 'No se pudo iniciar sesión.');
    }

    setAuthToken(response.data.token);
    setUser(response.data.user);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authLogout();
    } finally {
      clearAuthToken();
      setUser(null);
      setStatus('anonymous');
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, logout }),
    [user, status, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return context;
}
