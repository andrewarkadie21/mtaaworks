import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

const NotificationsContext = createContext(null);

const POLL_MS = 30000;

/**
 * Keeps the person's notifications fresh: loads them once, then checks again
 * every 30 seconds while the tab is open and whenever the window regains focus.
 */
export function NotificationsProvider({ children }) {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const data = await api.notifications({ limit: 30 });
      setItems(data.data);
      setUnread(data.unread_count);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refresh();

    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, POLL_MS);
    window.addEventListener('focus', refresh);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  async function markRead(id) {
    setItems((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await api.markNotificationRead(id);
    } finally {
      refresh();
    }
  }

  async function markAllRead() {
    setItems((list) => list.map((n) => ({ ...n, read: true })));
    setUnread(0);
    try {
      await api.markAllNotificationsRead();
    } finally {
      refresh();
    }
  }

  return (
    <NotificationsContext.Provider value={{ items, unread, loaded, error, refresh, markRead, markAllRead }}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationsProvider');
  }
  return context;
}
