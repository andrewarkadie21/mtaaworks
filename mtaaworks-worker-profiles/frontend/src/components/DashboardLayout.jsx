import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  Briefcase,
  CalendarCheck,
  Home,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Search,
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Logo } from './ui';

function navItems(role) {
  if (role === 'admin') {
    return [
      { to: '/admin', label: 'Overview', Icon: LayoutDashboard, end: true },
      { to: '/admin/users', label: 'Users', Icon: Users },
      { to: '/admin/activity', label: 'Activity', Icon: Activity },
    ];
  }
  if (role === 'worker') {
    return [
      { to: '/dashboard', label: 'Home', Icon: Home, end: true },
      { to: '/dashboard/jobs', label: 'Find work', Icon: Search },
      { to: '/dashboard/bookings', label: 'Bookings', Icon: CalendarCheck },
      { to: '/dashboard/workers', label: 'Workers', Icon: Users },
      { to: '/dashboard/profile', label: 'Profile', Icon: User },
    ];
  }
  return [
    { to: '/dashboard', label: 'Home', Icon: Home, end: true },
    { to: '/dashboard/jobs', label: 'My jobs', Icon: Briefcase },
    { to: '/post-job', label: 'Post a job', Icon: PlusCircle },
    { to: '/dashboard/workers', label: 'Workers', Icon: Users },
    { to: '/dashboard/bookings', label: 'Bookings', Icon: CalendarCheck },
    { to: '/dashboard/profile', label: 'Profile', Icon: User },
  ];
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const items = navItems(user?.role);

  return (
    <div className="theme-light min-h-svh bg-bg pb-24 md:pb-8">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-3">
          <Logo />

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {items.map(({ to, label, Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                    isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:text-ink'
                  }`
                }
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>

          <Button variant="ghost" onClick={logout} className="px-3 text-sm">
            <LogOut className="size-4" aria-hidden="true" />
            Log out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-6">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto flex max-w-lg">
          {items.map(({ to, label, Icon, end }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold sm:text-xs ${
                    isActive ? 'text-brand' : 'text-muted'
                  }`
                }
              >
                <Icon className="size-5 sm:size-6" aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}