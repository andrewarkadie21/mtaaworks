import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Briefcase, CalendarCheck, Clock, MapPin, ShieldCheck, Star, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import BookingCard from '../components/BookingCard';

function TrustBadge({ score }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-ink">
      <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
      Trust score {Number(score ?? 0).toFixed(2)}
    </span>
  );
}

function Greeting({ name }) {
  return (
    <section aria-labelledby="greeting">
      <p className="text-muted">Habari,</p>
      <h1 id="greeting" className="text-3xl font-bold tracking-tight text-ink">
        {name}
      </h1>
    </section>
  );
}

function StatRow({ items }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(({ label, value, Icon }) => (
        <div key={label} className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-muted">{label}</p>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{value}</p>
        </div>
      ))}
    </div>
  );
}

function Empty({ children }) {
  return (
    <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-5 text-sm text-muted">
      {children}
    </p>
  );
}

function ErrorNote({ children }) {
  return (
    <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
      {children}
    </p>
  );
}

function ClientHome({ firstName }) {
  const [workers, setWorkers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.topWorkers(), api.myJobs(), api.bookings()])
      .then(([topWorkers, myJobs, myBookings]) => {
        setWorkers(topWorkers);
        setJobs(myJobs);
        setBookings(myBookings);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const pending = bookings.filter((b) => b.status === 'pending');
  const toRate = bookings.filter((b) => b.status === 'completed' && (!b.review || !b.vouched));

  return (
    <div className="flex flex-col gap-8">
      <Greeting name={firstName} />

      <StatRow
        items={[
          { label: 'Open jobs', value: loading ? '-' : jobs.filter((j) => j.status === 'open').length, Icon: Briefcase },
          { label: 'Waiting on workers', value: loading ? '-' : pending.length, Icon: Clock },
          { label: 'Waiting for your rating', value: loading ? '-' : toRate.length, Icon: Star },
          { label: 'Jobs completed', value: loading ? '-' : bookings.filter((b) => b.status === 'completed').length, Icon: CalendarCheck },
        ]}
      />

      <section className="flex flex-col gap-4 rounded-2xl bg-brand p-5 text-brand-fg sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-balance">What do you need done today?</h2>
          <p className="mt-1 opacity-90 text-pretty">
            Post a job and we will match you with trusted people in your mtaa.
          </p>
        </div>
        <Link
          to="/post-job"
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#e8a94d] px-6 font-semibold text-[#17372d] transition-colors hover:bg-[#f2bd68]"
        >
          Post a job
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>

      {error && <ErrorNote>{error}</ErrorNote>}

      {toRate.length > 0 && (
        <Link
          to="/dashboard/bookings"
          className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-accent-soft px-4 py-3 font-semibold text-ink"
        >
          <span>
            {toRate.length} completed {toRate.length === 1 ? 'job is' : 'jobs are'} waiting for your rating or vouch
          </span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      )}

      <section aria-labelledby="pending-requests" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="pending-requests" className="font-semibold text-ink">
            Pending requests
          </h2>
          <Link to="/dashboard/bookings" className="text-sm font-semibold text-brand hover:underline">
            All bookings
          </Link>
        </div>
        {loading ? (
          <Empty>Loading...</Empty>
        ) : pending.length === 0 ? (
          <Empty>No pending requests. Post a job and pick a worker from your matches.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {pending.slice(0, 3).map((b) => (
              <li key={b.id}>
                <Link
                  to="/dashboard/bookings"
                  className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 transition-colors hover:bg-brand-soft"
                >
                  <span className="min-w-0 truncate text-ink">{b.job.title}</span>
                  <span className="shrink-0 text-sm text-muted">Waiting for {b.worker.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="top-workers" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="top-workers" className="font-semibold text-ink">
            Top vouched workers
          </h2>
          <Link to="/dashboard/workers" className="text-sm font-semibold text-brand hover:underline">
            Browse all
          </Link>
        </div>
        {loading ? (
          <Empty>Loading...</Empty>
        ) : workers.length === 0 ? (
          <Empty>No workers have joined yet.</Empty>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {workers.map((worker) => (
              <li key={worker.worker_profile_id}>
                <Link
                  to={`/dashboard/workers/${worker.worker_id}`}
                  className="block rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-brand hover:bg-brand-soft/40"
                >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">{worker.name}</p>
                    <p className="text-sm capitalize text-muted">{worker.skill_category}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="inline-flex items-center gap-1 text-sm font-semibold text-ink">
                      <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
                      {Number(worker.trust_score ?? 0).toFixed(2)}
                    </p>
                    <p className="text-xs text-muted">{worker.vouch_count} vouches</p>
                  </div>
                </div>
                {worker.location && (
                  <p className="mt-3 inline-flex items-center gap-1 text-sm text-muted">
                    <MapPin className="size-3.5" aria-hidden="true" />
                    {worker.location}
                  </p>
                )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent-jobs" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="recent-jobs" className="font-semibold text-ink">
            Your recent jobs
          </h2>
          {jobs.length > 0 && (
            <Link to="/dashboard/jobs" className="text-sm font-semibold text-brand hover:underline">
              See all
            </Link>
          )}
        </div>
        {loading ? (
          <Empty>Loading...</Empty>
        ) : jobs.length === 0 ? (
          <Empty>You have not posted a job yet.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {jobs.slice(0, 3).map((job) => (
              <li key={job.id}>
                {job.status === 'open' ? (
                  <Link
                    to={`/jobs/${job.id}/matches`}
                    className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 transition-colors hover:bg-brand-soft"
                  >
                    <span className="min-w-0 truncate text-ink">{job.title}</span>
                    <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold capitalize text-brand">
                      {job.status}
                    </span>
                  </Link>
                ) : (
                  <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
                    <span className="min-w-0 truncate text-ink">{job.title}</span>
                    <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold capitalize text-brand">
                      {job.status}
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function WorkerHome({ user, firstName }) {
  const { updateUser } = useAuth();
  const profile = user.worker_profile;
  const available = Boolean(profile?.is_available);

  const [jobs, setJobs] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const skill = (profile?.skill_category || '').toLowerCase();

    api.me().then(updateUser).catch(() => {});

    Promise.all([api.openJobs(), api.bookings()])
      .then(([openJobs, myBookings]) => {
        const matching = (openJobs.data || []).filter(
          (job) => job.skill_category && job.skill_category.toLowerCase() === skill
        );
        setJobs(matching.slice(0, 3));
        setBookings(myBookings);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [profile?.skill_category]);

  function replace(updated) {
    setBookings((list) => list.map((b) => (b.id === updated.id ? updated : b)));
  }

  async function toggleAvailability() {
    setSaving(true);
    setError('');
    try {
      const updated = await api.updateProfile({ is_available: !available });
      updateUser(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const pending = bookings.filter((b) => b.status === 'pending');
  const inProgress = bookings.filter((b) => b.status === 'confirmed');

  return (
    <div className="flex flex-col gap-8">
      <Greeting name={firstName} />

      <StatRow
        items={[
          { label: 'Trust score', value: Number(profile?.trust_score ?? 0).toFixed(2), Icon: ShieldCheck },
          { label: 'Vouches', value: profile?.vouch_count ?? 0, Icon: Users },
          { label: 'New requests', value: loading ? '-' : pending.length, Icon: Clock },
          { label: 'Jobs completed', value: loading ? '-' : bookings.filter((b) => b.status === 'completed').length, Icon: CalendarCheck },
        ]}
      />

      {error && <ErrorNote>{error}</ErrorNote>}

      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold text-ink">{user.name}</h2>
            <p className="capitalize text-muted">{profile?.skill_category}</p>
          </div>
          <TrustBadge score={profile?.trust_score} />
        </div>
        <p className="text-sm text-muted">
          {profile?.vouch_count ?? 0} vouches. Get vouched by neighbours to raise your score.
        </p>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-bg px-4 py-3">
          <div>
            <p className="font-semibold text-ink">{available ? 'You are available' : 'You are unavailable'}</p>
            <p className="text-sm text-muted">
              {available ? 'Clients can find and match you.' : 'You will not appear in matches.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={available}
            aria-label="Available for work"
            disabled={saving}
            onClick={toggleAvailability}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
              available ? 'bg-brand' : 'bg-line'
            }`}
          >
            <span
              className={`absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform ${
                available ? 'translate-x-6' : ''
              }`}
            />
          </button>
        </div>
      </section>

      <section aria-labelledby="new-requests" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="new-requests" className="font-semibold text-ink">
            New requests
          </h2>
          <Link to="/dashboard/bookings" className="text-sm font-semibold text-brand hover:underline">
            All bookings
          </Link>
        </div>
        {loading ? (
          <Empty>Loading...</Empty>
        ) : pending.length === 0 ? (
          <Empty>No new requests right now.</Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {pending.slice(0, 3).map((b) => (
              <BookingCard key={b.id} booking={b} role="worker" onChange={replace} />
            ))}
          </div>
        )}
        {inProgress.length > 0 && (
          <Link
            to="/dashboard/bookings"
            className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3 font-semibold text-brand"
          >
            <span>
              {inProgress.length} {inProgress.length === 1 ? 'job' : 'jobs'} in progress
            </span>
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        )}
      </section>

      <section aria-labelledby="open-jobs" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="open-jobs" className="font-semibold text-ink">
            Open jobs in your skill
          </h2>
          <Link to="/dashboard/jobs" className="text-sm font-semibold text-brand hover:underline">
            See all
          </Link>
        </div>
        {loading ? (
          <Empty>Loading...</Empty>
        ) : jobs.length === 0 ? (
          <Empty>No open jobs in your skill right now.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {jobs.map((job) => (
              <li key={job.id} className="rounded-xl border border-line bg-surface p-4">
                <p className="font-semibold text-ink">{job.title}</p>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{job.description}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-sm text-muted">
                  {job.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {job.location}
                    </span>
                  )}
                  {job.budget && <span>KES {job.budget}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0];

  if (user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  return user?.role === 'worker' ? (
    <WorkerHome user={user} firstName={firstName} />
  ) : (
    <ClientHome firstName={firstName} />
  );
}