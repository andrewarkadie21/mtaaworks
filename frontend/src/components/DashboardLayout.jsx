import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Briefcase, CalendarCheck, Home, LifeBuoy, PlusCircle, Search, User, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NotificationsProvider, useNotifications } from '../context/NotificationsContext';
import AppShell from './AppShell';
import { timeAgo } from './WorkerBits';

export const TYPE_LABELS = {
  request: 'New request',
  accepted: 'Accepted',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Job done',
  rated: 'Rating',
  vouch: 'Vouch',
  verified: 'Verified',
  reinstated: 'Account',
};

const FOOTER = [
  { to: '/dashboard/profile', label: 'My profile', Icon: User },
  { to: '/dashboard/help', label: 'Help', Icon: LifeBuoy },
];

function NotificationBell() {
  const { items, unread, loaded, error, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    function onPointer(e) {
      if (box.current && !box.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function openItem(item) {
    setOpen(false);
    if (!item.read) markRead(item.id);
    navigate(item.link || '/dashboard/notifications');
  }

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        className="relative flex size-11 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-brand"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold leading-5 text-ink">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-4 shadow-[0_12px_40px_rgba(28,25,23,0.12)]">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold text-ink">Notifications</p>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unread === 0}
              className="text-sm font-semibold text-brand disabled:text-muted disabled:opacity-60"
            >
              Mark all read
            </button>
          </div>

          <div className="mt-2 max-h-96 overflow-y-auto">
            {error && !loaded ? (
              <p className="py-4 text-sm text-danger">{error}</p>
            ) : !loaded ? (
              <p className="py-4 text-sm text-muted" role="status">Loading...</p>
            ) : items.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">Nothing yet. We will tell you when something happens.</p>
            ) : (
              <ul>
                {items.slice(0, 6).map((item, i) => (
                  <li key={item.id} className={i > 0 ? 'border-t border-line' : ''}>
                    <button type="button" onClick={() => openItem(item)} className="flex w-full items-start gap-3 py-3 text-left">
                      <span
                        className={`mt-1.5 size-2.5 shrink-0 rounded-full ${item.read ? 'bg-transparent' : 'bg-accent'}`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm leading-snug text-ink [overflow-wrap:anywhere] ${item.read ? '' : 'font-semibold'}`}>
                          {item.message}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">
                          {TYPE_LABELS[item.type] || 'Update'} · {timeAgo(item.created_at)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            to="/dashboard/notifications"
            onClick={() => setOpen(false)}
            className="mt-2 block rounded-xl bg-brand-soft px-4 py-2.5 text-center text-sm font-semibold text-brand"
          >
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
}

function Shell() {
  const { user } = useAuth();
  const { unread } = useNotifications();
  const isWorker = user?.role === 'worker';

  const menu = isWorker
    ? [
        { to: '/dashboard', label: 'Home', Icon: Home, end: true },
        { to: '/dashboard/jobs', label: 'Find work', Icon: Search },
        { to: '/dashboard/bookings', label: 'Bookings', Icon: CalendarCheck },
        { to: '/dashboard/workers', label: 'Workers', Icon: Users },
        { to: '/dashboard/notifications', label: 'Notifications', Icon: Bell, badge: unread },
      ]
    : [
        { to: '/dashboard', label: 'Home', Icon: Home, end: true },
        { to: '/dashboard/jobs', label: 'My jobs', Icon: Briefcase },
        { to: '/post-job', label: 'Post a job', Icon: PlusCircle },
        { to: '/dashboard/bookings', label: 'Bookings', Icon: CalendarCheck },
        { to: '/dashboard/workers', label: 'Workers', Icon: Users },
        { to: '/dashboard/notifications', label: 'Notifications', Icon: Bell, badge: unread },
      ];

  return (
    <AppShell
      menu={menu}
      footer={FOOTER}
      searchPlaceholder="Search workers by name, skill or area"
      searchTo={(term) => (term ? `/dashboard/workers?q=${encodeURIComponent(term)}` : '/dashboard/workers')}
      bell={<NotificationBell />}
      roleLabel={isWorker ? 'Worker' : 'Client'}
      profileTo="/dashboard/profile"
    />
  );
}

export default function DashboardLayout() {
  return (
    <NotificationsProvider>
      <Shell />
    </NotificationsProvider>
  );
}
