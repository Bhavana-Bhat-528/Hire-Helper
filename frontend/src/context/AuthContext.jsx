import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { getStoredAuth, setStoredAuth } from '../utils/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredAuth().user);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchCurrentUser = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.get('/users/me');
      if (data && data.user) {
        setUser(data.user);
        setStats(data.stats || null);
        setStoredAuth(data.user);
      }
    } catch (err) {
      console.warn('Could not load current user session:', err.message);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  const updateUserProfile = async (updates) => {
    const data = await api.patch('/users/me', updates);
    if (data && data.user) {
      setUser(data.user);
      setStoredAuth(data.user);
    }
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        stats,
        isLoading,
        error,
        refreshUser: fetchCurrentUser,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
