import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  ReactNode
} from 'react';

import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  login as apiLogin,
  refresh as apiRefresh,
  logout as apiLogout
} from '../api/client';

/* ---------------- TYPES ---------------- */

type AdminUser = {
  id: string;
  username: string;
  role: 'admin';
  name: string;
};

type DriverUser = {
  id: string;
  username: string;
  role: 'driver';
  name: string;
  vehicle?: string;
};

export type User = AdminUser | DriverUser | null;

export type LoginResult =
  | { success: true; user: User }
  | { success: false; message: string };

type AuthContextType = {
  user: User;
  login: (username: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  loading: boolean;
  isAdmin: boolean;
  isDriver: boolean;
};

/* ---------------- CONTEXT ---------------- */

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

/* ---------------- PROVIDER ---------------- */

export const AuthProvider: React.FC<{ children?: ReactNode }> = ({
  children
}) => {
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState(true);

  /* 🔁 Restore session on reload */
  useEffect(() => {
    const storedUser = localStorage.getItem('fm_user');
    const access = getAccessToken();
    const refresh = getRefreshToken();

    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('fm_user');
      }
    }

    const tryRefresh = async () => {
      if (!access && refresh) {
        try {
          const data = await apiRefresh(refresh);
          if (data?.accessToken) {
            setTokens(data.accessToken, data.refreshToken || refresh);
          }
        } catch {
          clearTokens();
          setUser(null);
        }
      }
      setLoading(false);
    };

    if (!access && refresh) tryRefresh();
    else setLoading(false);
  }, []);

  /* ✅ SINGLE, CORRECT LOGIN */
  const login = async (
    username: string,
    password: string
  ): Promise<LoginResult> => {
    try {
      const data = await apiLogin(username, password);

      if (!data?.accessToken || !data?.user) {
        return { success: false, message: 'Invalid server response' };
      }

      setTokens(data.accessToken, data.refreshToken);
      setUser(data.user);
      localStorage.setItem('fm_user', JSON.stringify(data.user));

      return { success: true, user: data.user };
    } catch (e: any) {
      return {
        success: false,
        message: e?.data?.message || 'Invalid credentials'
      };
    }
  };

  const logout = async () => {
    const refresh = getRefreshToken();
    try {
      if (refresh) await apiLogout(refresh);
    } catch {
      // ignore
    }
    clearTokens();
    localStorage.removeItem('fm_user');
    setUser(null);
  };

  const value: AuthContextType = {
    user,
    login,
    logout,
    loading,
    isAdmin: user?.role === 'admin',
    isDriver: user?.role === 'driver'
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
