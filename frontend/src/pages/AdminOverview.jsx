import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, CalendarCheck, TrendingUp, UserPlus, Users } from 'lucide-react';
import { api } from '../lib/api';
import { ActivityList, CHART_GREEN, ChangeChip, Panel } from '../components/AdminBits';

const PERIODS = [
  { key: 'day', label: 'Daily', previous: 'yesterday', since: 'since midnight', span: 'last 14 days' },
  { key: 'week', label: 'Weekly', previous: 'last week', since: 'since Monday', span: 'last 8 weeks' },
  { key: 'month', label: 'Monthly', previous: 'last month', since: 'since the 1st', span: 'last 12 months' },
];

const METRICS = [
  { key: 'people', label: 'New people' },
  { key: 'jobs', label: 'Jobs posted' },
  { key: 'bookings', label: 'Booking requests' },
  { key: 'vouches', label: 'Vouches given' },
];

function StatCard({ label, Icon, card, note }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{label}</p>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight text-ink tabular-nums">{card.value}</p>
      <div className="mt-2">
        <ChangeChip change={card.change} label={note} />
      </div>
    </div>
  );
}

function roundedTop(max) {
  if (max <= 4) return 4;
  return Math.ceil(max / 4) * 4;
}

function BarChart({ labels, values, name }) {
  const [active, setActive] = useState(null);
  const top = roundedTop(Math.max(0, ...values));
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => Math.round(top * f));

  return (
    <div>
      <div className="flex gap-3">
        <div className="flex h-56 flex-col justify-between pb-0 text-right text-xs tabular-nums text-muted" aria-hidden="true">
          {ticks.map((t, i) => (
            <span key={i} className="leading-none">{t}</span>
          ))}
        </div>

        <div className="relative h-56 flex-1">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {ticks.map((_, i) => (
              <div key={i} className="border-t border-line" />
            ))}
          </div>

          <div className="absolute inset-0 flex items-end gap-1 sm:gap-2" onMouseLeave={() => setActive(null)}>
            {values.map((value, i) => {
              const height = (value / top) * 100;
              return (
                <button
                  key={labels[i] + i}
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  aria-label={`${labels[i]}: ${value} ${name.toLowerCase()}`}
                  className="group relative flex h-full flex-1 items-end justify-center focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <span
                    className="block w-full max-w-9 rounded-t-md"
                    style={{
                      height: `${height}%`,
                      minHeight: value > 0 ? 3 : 0,
                      backgroundColor: CHART_GREEN,
                      opacity: active === null || active === i ? 1 : 0.55,
                    }}
                  />
                  {active === i && (
                    <span
                      className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-bg shadow-lg"
                      style={{ bottom: `calc(${height}% + 8px)` }}
                    >
                      {labels[i]}: {value}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-2 flex gap-3" aria-hidden="true">
        <span className="w-6 shrink-0" />
        <div className="flex flex-1 gap-1 sm:gap-2">
          {labels.map((label, i) => (
            <span key={label + i} className="flex-1 truncate text-center text-[10px] text-muted sm:text-xs">
              {values.length <= 8 || (values.length - 1 - i) % 2 === 0 ? label : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function DataTable({ labels, values, name }) {
  return (
    <div className="max-h-64 overflow-auto rounded-xl border border-line">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-bg text-left text-muted">
          <tr>
            <th className="px-4 py-2 font-semibold">Period</th>
            <th className="px-4 py-2 text-right font-semibold">{name}</th>
          </tr>
        </thead>
        <tbody>
          {labels.map((label, i) => (
            <tr key={label + i} className="border-t border-line">
              <td className="px-4 py-2 text-ink">{label}</td>
              <td className="px-4 py-2 text-right tabular-nums text-ink">{values[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminOverview() {
  const [period, setPeriod] = useState('week');
  const [metric, setMetric] = useState('people');
  const [asTable, setAsTable] = useState(false);
  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .adminAnalytics(period)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [period]);

  useEffect(() => {
    api.adminStats().then(setStats).catch(() => setStats(null));
  }, []);

  const meta = PERIODS.find((p) => p.key === period);
  const metricMeta = METRICS.find((m) => m.key === metric);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Overview</h1>
          <p className="mt-1 text-muted">How MtaaWorks is being used, compared with the period before.</p>
        </div>

        <div role="tablist" aria-label="Time period" className="inline-flex rounded-full border border-line bg-surface p-1">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              role="tab"
              type="button"
              aria-selected={period === p.key}
              onClick={() => setPeriod(p.key)}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold transition-colors ${
                period === p.key ? 'bg-brand text-brand-fg' : 'text-muted hover:text-ink'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {!data && !error && <p className="text-muted" role="status">Loading...</p>}

      {data && (
        <div className={`flex flex-col gap-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="New people" Icon={UserPlus} card={data.cards.new_people} note={`vs ${meta.previous}`} />
            <StatCard label="All people" Icon={Users} card={data.cards.total_people} note={meta.since} />
            <StatCard label="Jobs posted" Icon={Briefcase} card={data.cards.jobs_posted} note={`vs ${meta.previous}`} />
            <StatCard label="Jobs completed" Icon={CalendarCheck} card={data.cards.bookings_completed} note={`vs ${meta.previous}`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Panel
              className="lg:col-span-2"
              title="Platform activity"
              Icon={TrendingUp}
              note={`${metricMeta.label}, ${meta.span}`}
              action={
                <button
                  type="button"
                  onClick={() => setAsTable(!asTable)}
                  aria-pressed={asTable}
                  className="min-h-10 rounded-full border border-line px-4 text-sm font-semibold text-muted hover:text-brand"
                >
                  {asTable ? 'Show chart' : 'Show table'}
                </button>
              }
            >
              <div className="mb-4 flex flex-wrap gap-2">
                {METRICS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={metric === m.key}
                    onClick={() => setMetric(m.key)}
                    className={`min-h-10 rounded-full px-4 text-sm font-semibold transition-colors ${
                      metric === m.key ? 'bg-brand-soft text-brand' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {asTable ? (
                <DataTable labels={data.series.labels} values={data.series[metric]} name={metricMeta.label} />
              ) : (
                <BarChart labels={data.series.labels} values={data.series[metric]} name={metricMeta.label} />
              )}
            </Panel>

            <Panel
              title="Recent activity"
              action={
                <Link to="/admin/activity" className="text-sm font-semibold text-brand">
                  Vouches
                </Link>
              }
            >
              <ActivityList events={data.recent} />
            </Panel>
          </div>

          {stats && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: 'Open jobs', value: stats.jobs.open ?? 0 },
                { label: 'Requests waiting for a worker', value: stats.bookings.pending ?? 0 },
                { label: 'Average trust score', value: Number(stats.average_trust).toFixed(2) },
                {
                  label: 'Suspended accounts',
                  value: stats.users.suspended,
                  to: '/admin/users?status=suspended',
                },
              ].map((item) => {
                const inner = (
                  <>
                    <p className="text-sm text-muted">{item.label}</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{item.value}</p>
                  </>
                );
                return item.to ? (
                  <Link key={item.label} to={item.to} className="rounded-2xl border border-line bg-surface p-5 hover:border-brand">
                    {inner}
                  </Link>
                ) : (
                  <div key={item.label} className="rounded-2xl border border-line bg-surface p-5">
                    {inner}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
