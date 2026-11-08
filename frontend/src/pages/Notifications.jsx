import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../context/NotificationsContext';
import { TYPE_LABELS } from '../components/DashboardLayout';
import { timeAgo } from '../components/WorkerBits';
import { Button } from '../components/ui';

export default function Notifications() {
  const { items, unread, loaded, error, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');

  const shown = filter === 'unread' ? items.filter((n) => !n.read) : items;

  function open(item) {
    if (!item.read) markRead(item.id);
    if (item.link) navigate(item.link);
  }

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Notifications</h1>
          <p className="mt-1 text-muted">
            {unread > 0 ? `${unread} unread` : 'You are all caught up'}. Requests, answers, ratings and vouches show up here.
          </p>
        </div>
        <Button variant="outline" onClick={markAllRead} disabled={unread === 0}>
          Mark all as read
        </Button>
      </header>

      <div role="tablist" aria-label="Filter" className="inline-flex w-fit rounded-full border border-line bg-surface p-1">
        {[
          ['all', 'All'],
          ['unread', 'Unread'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            onClick={() => setFilter(key)}
            className={`min-h-10 rounded-full px-5 text-sm font-semibold transition-colors ${
              filter === key ? 'bg-brand text-brand-fg' : 'text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && !loaded && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {!loaded && !error ? (
        <p className="text-muted" role="status">Loading...</p>
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-center text-muted">
          {filter === 'unread' ? 'Nothing unread.' : 'No notifications yet.'}
        </p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
          {shown.map((item, i) => (
            <li key={item.id} className={i > 0 ? 'border-t border-line' : ''}>
              <button
                type="button"
                onClick={() => open(item)}
                className={`flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-brand-soft/40 ${
                  item.read ? '' : 'bg-accent-soft/40'
                }`}
              >
                <span
                  className={`mt-2 size-2.5 shrink-0 rounded-full ${item.read ? 'bg-line' : 'bg-accent'}`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className={`block text-ink [overflow-wrap:anywhere] ${item.read ? '' : 'font-semibold'}`}>
                    {item.message}
                  </span>
                  <span className="mt-1 block text-sm text-muted">{timeAgo(item.created_at)}</span>
                </span>
                <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                  {TYPE_LABELS[item.type] || 'Update'}
                </span>
                {!item.read && <span className="sr-only">Unread</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {items.length >= 30 && <p className="text-sm text-muted">Showing your latest 30.</p>}
    </div>
  );
}
