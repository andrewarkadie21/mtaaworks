import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Search,
  Settings,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { ActivityList, initials } from './AdminBits';
import { Logo } from './ui';

const MENU = [
  { to: '/admin', label: 'Overview', Icon: LayoutDashboard, end: true },
  { to: '/admin/analytics', label: 'Analytics', Icon: TrendingUp },
  { to: '/admin/users', label: 'Users', Icon: Users },
  { to: '/admin/activity', label: 'Vouch activity', Icon: Activity },
];

function itemClass({ isActive }) {
  return `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
    isActive ? 'bg-brand text-brand-fg' : 'text-muted hover:bg-brand-soft hover:text-brand'
  }`;
}

function SidebarContent({ onLogout }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-6 pt-5">
        <Logo />
      </div>

      <nav aria-label="Admin" className="flex-1 px-3">
        <p className="px-3 pb-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">Menu</p>
        <ul className="flex flex-col gap-1">
          {MENU.map(({ to, label, Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={itemClass}>
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-line px-3 py-4">
        <ul className="flex flex-col gap-1">
          <li>
            <NavLink to="/admin/settings" className={itemClass}>
              <Settings className="size-5" aria-hidden="true" />
              Settings
            </NavLink>
          </li>
          <li>
            <NavLink to="/admin/help" className={itemClass}>
              <LifeBuoy className="size-5" aria-hidden="true" />
              Help
            </NavLink>
          </li>
          <li>
            <button
              type="button"
              onClick={onLogout}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted transition-colors hover:bg-danger/10 hover:text-danger"
            >
              <LogOut className="size-5" aria-hidden="true" />
              Log out
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    api
      .adminAnalytics('day')
      .then((data) => {
        setEvents(data.recent);
        setError('');
      })
      .catch((err) => setError(err.message));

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

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Latest activity"
        className="flex size-11 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-brand"
      >
        <Bell className="size-5" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-4 shadow-[0_12px_40px_rgba(28,25,23,0.12)]">
          <p className="font-semibold text-ink">Latest activity</p>
          <div className="mt-2 max-h-80 overflow-y-auto">
            {error ? (
              <p className="py-4 text-sm text-danger">{error}</p>
            ) : events === null ? (
              <p className="py-4 text-sm text-muted" role="status">Loading...</p>
            ) : (
              <ActivityList events={events.slice(0, 5)} compact />
            )}
          </div>
          <Link
            to="/admin/activity"
            onClick={() => setOpen(false)}
            className="mt-2 block rounded-xl bg-brand-soft px-4 py-2.5 text-center text-sm font-semibold text-brand"
          >
            See vouch activity
          </Link>
        </div>
      )}
    </div>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [term, setTerm] = useState('');

  useEffect(() => {
    setDrawer(false);
  }, [location.pathname]);

  function handleSearch(e) {
    e.preventDefault();
    const text = term.trim();
    navigate(text ? `/admin/users?search=${encodeURIComponent(text)}` : '/admin/users');
  }

  return (
    <div className="theme-light min-h-svh bg-bg text-ink">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-line bg-surface lg:block">
        <SidebarContent onLogout={logout} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setDrawer(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-surface shadow-xl">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawer(false)}
              className="absolute right-3 top-4 flex size-10 items-center justify-center rounded-full text-muted hover:text-ink"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <SidebarContent onLogout={logout} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-line bg-bg/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-label="Open menu"
              className="flex size-11 items-center justify-center rounded-full border border-line bg-surface text-muted lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>

            <form onSubmit={handleSearch} role="search" className="relative min-w-0 flex-1 sm:max-w-md">
              <label htmlFor="admin-search" className="sr-only">Search people</label>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="admin-search"
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search people by name or email"
                className="min-h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-2 focus:outline-brand/20"
              />
            </form>

            <div className="ml-auto flex items-center gap-3">
              <Notifications />
              <Link
                to="/admin/settings"
                className="flex items-center gap-3 rounded-full border border-line bg-surface py-1 pl-1 pr-1 sm:pr-4"
              >
                <span className="flex size-9 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-fg" aria-hidden="true">
                  {initials(user?.name)}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-36 truncate text-sm font-semibold leading-tight text-ink">{user?.name}</span>
                  <span className="block text-xs leading-tight text-muted">Administrator</span>
                </span>
                <span className="sr-only sm:hidden">Account settings</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
