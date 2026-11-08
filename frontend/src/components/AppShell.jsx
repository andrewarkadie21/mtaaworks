import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { initials } from './WorkerBits';
import { Logo } from './ui';

function itemClass({ isActive }) {
  return `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
    isActive ? 'bg-brand text-brand-fg' : 'text-muted hover:bg-brand-soft hover:text-brand'
  }`;
}

function Sidebar({ menu, footer, onLogout }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-6 pt-5">
        <Logo />
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
        <p className="px-3 pb-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">Menu</p>
        <ul className="flex flex-col gap-1">
          {menu.map(({ to, label, Icon, end, badge }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={itemClass}>
                <Icon className="size-5" aria-hidden="true" />
                {label}
                {badge > 0 && (
                  <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-xs font-bold leading-4 text-ink">
                    <span className="sr-only">{badge} unread, </span>
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-line px-3 py-4">
        <ul className="flex flex-col gap-1">
          {footer.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink to={to} className={itemClass}>
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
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

/**
 * The sidebar, top bar and page area shared by the client and worker screens.
 * The pages themselves render through <Outlet />.
 */
export default function AppShell({ menu, footer, searchPlaceholder, searchTo, bell, roleLabel, profileTo }) {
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
    navigate(searchTo(term.trim()));
  }

  return (
    <div className="theme-light min-h-svh bg-bg text-ink">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-line bg-surface lg:block">
        <Sidebar menu={menu} footer={footer} onLogout={logout} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-surface shadow-xl">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawer(false)}
              className="absolute right-3 top-4 flex size-10 items-center justify-center rounded-full text-muted hover:text-ink"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <Sidebar menu={menu} footer={footer} onLogout={logout} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-line bg-bg/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-label="Open menu"
              className="flex size-11 items-center justify-center rounded-full border border-line bg-surface text-muted lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>

            <form onSubmit={handleSearch} role="search" className="relative min-w-0 flex-1 sm:max-w-md">
              <label htmlFor="shell-search" className="sr-only">{searchPlaceholder}</label>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="shell-search"
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder={searchPlaceholder}
                className="min-h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-2 focus:outline-brand/20"
              />
            </form>

            <div className="ml-auto flex items-center gap-3">
              {bell}
              <Link
                to={profileTo}
                className="flex items-center gap-3 rounded-full border border-line bg-surface py-1 pl-1 pr-1 sm:pr-4"
              >
                <span className="flex size-9 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-fg" aria-hidden="true">
                  {initials(user?.name)}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-36 truncate text-sm font-semibold leading-tight text-ink">{user?.name}</span>
                  <span className="block text-xs leading-tight text-muted">{roleLabel}</span>
                </span>
                <span className="sr-only sm:hidden">My profile</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
