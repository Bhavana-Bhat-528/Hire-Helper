import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { clearStoredAuth, getStoredAuth, setStoredAuth } from '../utils/api.js';
import { connectSocket, disconnectSocket } from '../utils/socket.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchCurrentUser = useCallback(async () => {
    const { token } = getStoredAuth();
    if (!token) {
      clearStoredAuth();
      setUser(null);
      setStats(null);
      setError(null);
      setIsLoading(false);
      return null;
    }

    try {
      setIsLoading(true);
      setError(null);
      const data = await api.get('/users/me');
      if (!data?.user) {
        setUser(null);
        setStats(null);
        return null;
      }
      setUser(data.user);
      setStats(data.stats || null);
      setStoredAuth(data.user);
      return data.user;
    } catch (requestError) {
      const status = requestError?.status;
      const isAuthFailure = status === 401 || status === 403;
      const cached = getStoredAuth();
      if (!isAuthFailure && cached?.user && cached?.token) {
        setUser(cached.user);
        setError(requestError.message);
        return cached.user;
      }
      setUser(null);
      setStats(null);
      setError(requestError.message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  useEffect(() => {
    if (!user) {
      disconnectSocket();
      return;
    }

    const socket = connectSocket();
    if (!socket) return;

    const handleSocketEvent = (event) => {
      window.dispatchEvent(new CustomEvent('hire-helper:sync', { detail: event }));
    };

    socket.onAny(handleSocketEvent);
    return () => {
      socket.offAny(handleSocketEvent);
    };
  }, [user]);

  useEffect(() => {
    const handleExpiredSession = () => {
      disconnectSocket();
      setUser(null);
      setStats(null);
      setIsLoading(false);
    };
    window.addEventListener('hire-helper:auth-expired', handleExpiredSession);
    return () => window.removeEventListener('hire-helper:auth-expired', handleExpiredSession);
  }, []);

  const login = async (credentials) => {
    const data = await api.post('/auth/signin', credentials);
    if (!data?.token || !data?.user) {
      throw new Error('Sign in response did not include a valid session.');
    }
    setStoredAuth(data.user, data.token);
    setUser(data.user);
    setStats(null);
    setError(null);
    setIsLoading(false);
    connectSocket();
    return data.user;
  };

  const logout = () => {
    disconnectSocket();
    clearStoredAuth();
    setUser(null);
    setStats(null);
    setError(null);
    setIsLoading(false);
  };

  const updateUserProfile = async (updates) => {
    const data = await api.patch('/users/me', updates);
    if (data?.user) {
      setUser(data.user);
      setStoredAuth(data.user);
    }
    return data;
  };

  const syncUser = useCallback((updatedUser) => {
    if (!updatedUser) return;
    setUser((currentUser) => ({ ...currentUser, ...updatedUser }));
    setStoredAuth({ ...(getStoredAuth().user || {}), ...updatedUser });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        stats,
        isLoading,
        error,
        refreshUser: fetchCurrentUser,
        updateUserProfile,
        syncUser,
        login,
        logout,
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
