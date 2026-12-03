import { createContext, useContext, useState, useCallback } from 'react';
import { login as apiLogin, getMe } from '../api/auth';
import type { User } from '../types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  login: async () => {},
  logout: () => {},
  isAuthenticated: false,
});

export function useAuth() {
  return useContext(AuthContext);
}

export function useAuthProvider(): AuthContextType {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem('admin_user');
    return stored ? JSON.parse(stored) : null;
  });
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem('admin_token')
  );

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiLogin(email, password);
    const jwt = result.token;

    localStorage.setItem('admin_token', jwt);

    // Verify admin role
    const me = await getMe();
    if (me.role !== 'admin') {
      localStorage.removeItem('admin_token');
      throw new Error('Access denied. Admin privileges required.');
    }

    localStorage.setItem('admin_user', JSON.stringify(me));
    setUser(me);
    setToken(jwt);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    setUser(null);
    setToken(null);
  }, []);

  return {
    user,
    token,
    login,
    logout,
    isAuthenticated: !!token && !!user,
  };
}
