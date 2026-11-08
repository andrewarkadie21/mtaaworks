import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Briefcase, CalendarCheck, Home, LifeBuoy, PlusCircle, Search, User, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import AppShell from './AppShell';

const WORKER_MENU = [
  { to: '/dashboard', label: 'Home', Icon: Home, end: true },
  { to: '/dashboard/jobs', label: 'Find work', Icon: Search },
  { to: '/dashboard/bookings', label: 'Bookings', Icon: CalendarCheck },
  { to: '/dashboard/workers', label: 'Workers', Icon: Users },
];

const CLIENT_MENU = [
  { to: '/dashboard', label: 'Home', Icon: Home, end: true },
  { to: '/dashboard/jobs', label: 'My jobs', Icon: Briefcase },
  { to: '/post-job', label: 'Post a job', Icon: PlusCircle },
  { to: '/dashboard/bookings', label: 'Bookings', Icon: CalendarCheck },
  { to: '/dashboard/workers', label: 'Workers', Icon: Users },
];

const FOOTER = [
  { to: '/dashboard/profile', label: 'My profile', Icon: User },
  { to: '/dashboard/help', label: 'Help', Icon: LifeBuoy },
];

/** What needs the person's attention, worked out from their bookings. */
function attentionItems(role, bookings) {
  const items = [];

  for (const b of bookings) {
    if (role === 'worker') {
      if (b.status === 'pending') {
        items.push({ key: b.id, urgent: true, tag: 'New request', text: `${b.client?.name || 'A client'} wants you for "${b.job.title}"` });
      } else if (b.status === 'confirmed') {
        items.push({ key: b.id, urgent: false, tag: 'In progress', text: `"${b.job.title}" for ${b.client?.name || 'a client'}` });
      }
    } else if (b.status === 'completed' && (!b.review || !b.vouched)) {
      items.push({
        key: b.id,
        urgent: true,
        tag: 'To do',
        text: `${!b.review ? 'Rate' : 'Vouch for'} ${b.worker.name} for "${b.job.title}"`,
      });
    } else if (b.status === 'confirmed') {
      items.push({ key: b.id, urgent: false, tag: 'Accepted', text: `${b.worker.name} accepted "${b.job.title}"` });
    } else if (b.status === 'pending') {
      items.push({ key: b.id, urgent: false, tag: 'Waiting', text: `Waiting for ${b.worker.name} to answer "${b.job.title}"` });
    }
  }

  return items.sort((a, z) => Number(z.urgent) - Number(a.urgent));
}

function AttentionBell({ role }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const box = useRef(null);

  function load() {
    api
      .bookings()
      .then((bookings) => {
        setItems(attentionItems(role, bookings));
        setError('');
      })
      .catch((err) => setError(err.message));
  }

  useEffect(load, [role]);

  useEffect(() => {
    if (!open) return undefined;

    load();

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const urgent = (items || []).filter((i) => i.urgent).length;

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={urgent > 0 ? `Needs your attention, ${urgent} waiting` : 'Needs your attention'}
        className="relative flex size-11 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-brand"
      >
        <Bell className="size-5" aria-hidden="true" />
        {urgent > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold leading-5 text-ink">
            {urgent > 9 ? '9+' : urgent}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-4 shadow-[0_12px_40px_rgba(28,25,23,0.12)]">
          <p className="font-semibold text-ink">Needs your attention</p>
          <div className="mt-2 max-h-80 overflow-y-auto">
            {error ? (
              <p className="py-4 text-sm text-danger">{error}</p>
            ) : items === null ? (
              <p className="py-4 text-sm text-muted" role="status">Loading...</p>
            ) : items.length === 0 ? (
              <p className="py-4 text-sm text-muted">You are all caught up.</p>
            ) : (
              <ul>
                {items.slice(0, 6).map((item, i) => (
                  <li key={item.key} className={i > 0 ? 'border-t border-line' : ''}>
                    <Link
                      to="/dashboard/bookings"
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-3 py-3"
                    >
                      <span className="min-w-0 flex-1 text-sm leading-snug text-ink [overflow-wrap:anywhere]">{item.text}</span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.urgent ? 'bg-accent-soft text-ink' : 'bg-brand-soft text-brand'
                        }`}
                      >
                        {item.tag}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link
            to="/dashboard/bookings"
            onClick={() => setOpen(false)}
            className="mt-2 block rounded-xl bg-brand-soft px-4 py-2.5 text-center text-sm font-semibold text-brand"
          >
            Open bookings
          </Link>
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout() {
  const { user } = useAuth();
  const isWorker = user?.role === 'worker';

  return (
    <AppShell
      menu={isWorker ? WORKER_MENU : CLIENT_MENU}
      footer={FOOTER}
      searchPlaceholder="Search workers by name, skill or area"
      searchTo={(term) => (term ? `/dashboard/workers?q=${encodeURIComponent(term)}` : '/dashboard/workers')}
      bell={<AttentionBell role={user?.role} />}
      roleLabel={isWorker ? 'Worker' : 'Client'}
      profileTo="/dashboard/profile"
    />
  );
}
