import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import IdleGuard from '../components/IdleGuard';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('mtaaworks_token');

    if (!token) {
      setLoading(false);
      return;
    }

    api
      .me()
      .then((data) => setUser(data))
      .catch(() => {
        localStorage.removeItem('mtaaworks_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function register(payload) {
    const data = await api.register(payload);
    localStorage.setItem('mtaaworks_token', data.token);
    setUser(data.user);
    return data;
  }

  async function login(payload) {
    const data = await api.login(payload);
    // With the emailed code switched on there is no token yet; the login page asks for the code.
    if (data.token) {
      localStorage.setItem('mtaaworks_token', data.token);
      setUser(data.user);
    }
    return data;
  }

  // Called with the object returned by POST /auth/google when it contains a token.
  function finishGoogleLogin(data) {
    localStorage.setItem('mtaaworks_token', data.token);
    setUser(data.user);
    return data;
  }

  async function timeOut() {
    await logout();
    window.location.assign('/login?reason=idle');
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      // token may already be invalid; clear local state regardless
    }
    localStorage.removeItem('mtaaworks_token');
    setUser(null);
  }

  function updateUser(nextUser) {
    setUser(nextUser);
  }

  return (
    <AuthContext.Provider value={{ user, loading, register, login, finishLogin: finishGoogleLogin, finishGoogleLogin, logout, updateUser }}>
      {children}
      {user && <IdleGuard key={user.id} role={user.role} onTimeout={timeOut} />}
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