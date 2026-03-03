import React, { createContext, useState, useEffect, useCallback } from 'react';
import type { AuthContextValue, User } from '../types/auth.types';
import {
  loginApi,
  registerApi,
  logoutApi,
  getStoredUser,
  getStoredAccessToken,
  tryRefreshToken,
  clearStoredTokens,
} from '../services/auth.service';

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On mount: restore session from stored tokens
  useEffect(() => {
    let cancelled = false;

    async function restoreSession(): Promise<void> {
      try {
        const storedUser = await getStoredUser();
        const accessToken = await getStoredAccessToken();

        if (storedUser && accessToken) {
          if (!cancelled) setUser(storedUser);
        } else if (storedUser) {
          // No access token — try refresh
          const refreshed = await tryRefreshToken();
          if (!cancelled) {
            if (refreshed) {
              const freshUser = await getStoredUser();
              setUser(freshUser);
            } else {
              await clearStoredTokens();
              setUser(null);
            }
          }
        }
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void restoreSession();
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<void> => {
    const data = await loginApi(email, password);
    setUser(data.user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string): Promise<void> => {
    const data = await registerApi(name, email, password);
    setUser(data.user);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    await logoutApi();
    setUser(null);
  }, []);

  const value: AuthContextValue = {
    user,
    isAuthenticated: user !== null,
    isLoading,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
