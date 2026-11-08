import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

/** Chart colours, checked for colour-blind separation. Green first, amber second. */
export const CHART_GREEN = '#1b8a5a';
export const CHART_AMBER = '#d38a14';

export function timeAgo(value) {
  if (!value) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
}

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Percentage change against the previous period. Always shows an arrow and a sign, not just colour. */
export function ChangeChip({ change, label }) {
  if (change === null || change === undefined) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Minus className="size-3.5" aria-hidden="true" />
        Nothing earlier to compare with
      </p>
    );
  }

  const up = change > 0;
  const flat = change === 0;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  const tone = flat ? 'bg-bg text-muted' : up ? 'bg-brand-soft text-brand' : 'bg-danger/10 text-danger';

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
      <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${tone}`}>
        <Icon className="size-3.5" aria-hidden="true" />
        {flat ? '0%' : `${up ? '+' : ''}${change}%`}
      </span>
      {label}
    </p>
  );
}

export function ActivityList({ events, compact = false }) {
  if (!events || events.length === 0) {
    return <p className="rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted">Nothing has happened yet.</p>;
  }

  return (
    <ul className="flex flex-col">
      {events.map((event, i) => (
        <li
          key={`${event.tag}-${event.at}-${i}`}
          className={`flex items-start gap-3 ${compact ? 'py-2.5' : 'py-3'} ${i > 0 ? 'border-t border-line' : ''}`}
        >
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand"
            aria-hidden="true"
          >
            {initials(event.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-snug text-ink [overflow-wrap:anywhere]">
              <span className="font-semibold">{event.name}</span> <span className="text-muted">{event.detail}</span>
            </p>
            <p className="mt-0.5 text-xs text-muted">{timeAgo(event.at)}</p>
          </div>
          <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-ink">
            {event.tag}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A plain horizontal bar. The number is always printed beside it. */
export function Meter({ value, max, color = CHART_GREEN, label }) {
  const width = max > 0 ? Math.max(value > 0 ? 3 : 0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line" role="img" aria-label={label}>
        <div className="h-full rounded-full" style={{ width: `${width}%`, backgroundColor: color }} />
      </div>
      <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums text-ink">{value}</span>
    </div>
  );
}

export function Panel({ title, Icon, note, action, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-ink">
            {Icon && <Icon className="size-4 text-brand" aria-hidden="true" />}
            {title}
          </h2>
          {note && <p className="mt-1 text-sm text-muted">{note}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
