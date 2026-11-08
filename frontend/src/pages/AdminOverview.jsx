import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, CalendarCheck, ShieldCheck, TrendingUp, Users } from 'lucide-react';
import { api } from '../lib/api';

function Card({ title, Icon, children }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="flex items-center gap-2 font-semibold text-ink">
        <Icon className="size-4 text-brand" aria-hidden="true" />
        {title}
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">{children}</dl>
    </section>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-bold text-ink">{value}</dd>
    </div>
  );
}

function Bars({ title, labels, values }) {
  const max = Math.max(1, ...values);

  return (
    <figure className="rounded-xl bg-bg p-4">
      <figcaption className="text-sm font-semibold text-ink">{title}</figcaption>
      <div
        className="mt-3 flex h-24 items-end gap-1.5"
        role="img"
        aria-label={`${title} per week: ${values.join(', ')}`}
      >
        {values.map((value, i) => (
          <div key={labels[i]} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs text-muted">{value}</span>
            <div className="w-full rounded-t bg-brand" style={{ height: `${Math.max(4, (value / max) * 56)}px` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5" aria-hidden="true">
        {labels.map((label) => (
          <span key={label} className="flex-1 truncate text-center text-[10px] text-muted">
            {label}
          </span>
        ))}
      </div>
    </figure>
  );
}

export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .adminStats()
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
        {error}
      </p>
    );
  }

  if (!stats) {
    return <p className="text-muted" role="status">Loading...</p>;
  }

  const { users, jobs, bookings, vouches, reviews, weekly } = stats;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Platform overview</h1>
        <p className="mt-1 text-muted">How MtaaWorks is being used right now.</p>
      </header>

      {users.suspended > 0 && (
        <Link
          to="/admin/users"
          className="rounded-xl bg-accent-soft px-4 py-3 text-sm font-semibold text-ink"
        >
          {users.suspended} {users.suspended === 1 ? 'account is' : 'accounts are'} suspended. Review them.
        </Link>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="People" Icon={Users}>
          <Stat label="Registered" value={users.total} />
          <Stat label="Workers" value={users.workers} />
          <Stat label="Clients" value={users.clients} />
          <Stat label="Community figures" value={users.community_figures} />
        </Card>

        <Card title="Jobs and bookings" Icon={Briefcase}>
          <Stat label="Open jobs" value={jobs.open ?? 0} />
          <Stat label="Completed jobs" value={jobs.completed ?? 0} />
          <Stat label="Pending requests" value={bookings.pending ?? 0} />
          <Stat label="Bookings completed" value={bookings.completed ?? 0} />
        </Card>

        <Card title="Trust" Icon={ShieldCheck}>
          <Stat label="Vouches given" value={vouches.total} />
          <Stat label="Mutual vouch pairs" value={vouches.mutual_pairs} />
          <Stat label="Average trust score" value={stats.average_trust.toFixed(2)} />
          <Stat label="Average rating" value={reviews.total ? `${reviews.average.toFixed(1)} / 5` : 'None yet'} />
        </Card>

        <Card title="Moderation" Icon={CalendarCheck}>
          <Stat label="Suspended accounts" value={users.suspended} />
          <Stat label="Bookings cancelled" value={bookings.cancelled ?? 0} />
          <Stat label="Reviews written" value={reviews.total} />
          <Stat label="Administrators" value={users.admins} />
        </Card>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          <TrendingUp className="size-4 text-brand" aria-hidden="true" />
          Growth, last 8 weeks
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Bars title="New people" labels={weekly.labels} values={weekly.users} />
          <Bars title="Bookings" labels={weekly.labels} values={weekly.bookings} />
          <Bars title="Vouches" labels={weekly.labels} values={weekly.vouches} />
        </div>
      </section>
    </div>
  );
}