import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('wmsu_palaro_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => localStorage.removeItem('wmsu_palaro_token'))
      .finally(() => setLoading(false));
  }, []);

  async function login(identifier, password) {
    const res = await api.post('/auth/login', { identifier, password });
    localStorage.setItem('wmsu_palaro_token', res.token);
    setUser(res.user);
    return res.user;
  }

  async function register(payload) {
    return api.post('/auth/register', payload);
  }

  function updateUser(nextUser) {
    setUser((prev) => (typeof nextUser === 'function' ? nextUser(prev) : nextUser));
  }

  async function refreshUser() {
    const res = await api.get('/auth/me');
    setUser(res.user);
    return res.user;
  }

  function logout() {
    localStorage.removeItem('wmsu_palaro_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
