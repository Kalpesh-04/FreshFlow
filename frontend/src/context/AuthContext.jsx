import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import {
  getToken,
  getStoredUser,
  saveSession,
  updateStoredUser,
  clearSession,
  setAuthNotice,
  isTokenExpired,
} from '../utils/authStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const initialToken = getToken();
  const initialValid = initialToken && !isTokenExpired(initialToken);

  const [token, setToken] = useState(() => (initialValid ? initialToken : null));
  const [user, setUser] = useState(() => (initialValid ? getStoredUser() : null));
  const [loading, setLoading] = useState(Boolean(initialValid));

  const refreshUser = useCallback(async () => {
    const saved = getToken();
    if (!saved) {
      setToken(null);
      setUser(null);
      setLoading(false);
      return;
    }

    if (isTokenExpired(saved)) {
      clearSession();
      setToken(null);
      setUser(null);
      setAuthNotice('Your session has expired. Please login again.');
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');
      if (data?.data?.user) {
        setUser(data.data.user);
        updateStoredUser(data.data.user);
      }
    } catch {
      clearSession();
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialToken && isTokenExpired(initialToken)) {
      clearSession();
      setAuthNotice('Your session has expired. Please login again.');
      setLoading(false);
      return;
    }
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    const { token: newToken, user: loggedUser } = data.data;
    saveSession(newToken, loggedUser);
    setToken(newToken);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    if (data.data?.pending_approval || !data.data?.token) {
      return { pending_approval: true, message: data.message, user: data.data?.user };
    }
    const { token: newToken, user: createdUser } = data.data;
    saveSession(newToken, createdUser);
    setToken(newToken);
    setUser(createdUser);
    return { pending_approval: false, user: createdUser };
  };

  const logout = async () => {
    try {
      if (getToken()) await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      clearSession();
      setToken(null);
      setUser(null);
    }
  };

  const updateLocalUser = (nextUser) => {
    setUser(nextUser);
    updateStoredUser(nextUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user && !isTokenExpired(token)),
        login,
        register,
        logout,
        refreshUser,
        updateLocalUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
