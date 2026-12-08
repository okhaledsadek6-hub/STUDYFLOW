import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, bootstrapSession, setSession, setAuthLostHandler } from './api.js';

export const AuthContext = createContext({ user: null, loading: false });
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuthLostHandler(() => setUser(null));
    bootstrapSession().then(u => { setUser(u); setLoading(false); });
  }, []);

  const authenticate = useCallback(async (path, body) => {
    const data = await api.post(path, body);
    setSession(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const value = {
    user, loading,
    login: (email, password) => authenticate('/auth/login', { email, password }),
    register: (name, email, password) => authenticate('/auth/register', { name, email, password }),
    logout: async () => { try { await api.post('/auth/logout'); } catch { /* ignore */ } setSession(null); setUser(null); }
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
