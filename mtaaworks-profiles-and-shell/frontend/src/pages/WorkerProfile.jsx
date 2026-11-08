import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { Alert, Button, Field } from '../components/ui';
import { Avatar, AvailabilityChip, Location, Stars, formatDate } from '../components/WorkerBits';

function Section({ title, children }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-semibold text-ink">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-bg px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 text-xl font-bold tabular-nums text-ink">{value}</p>
    </div>
  );
}

function VouchPanel({ worker, viewer, onVouched }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const first = worker.name?.split(' ')[0];

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api.vouchForWorker(worker.worker_id, { relationship_note: note.trim() || null });
      setMessage(`Thank you. ${first}'s trust score is now ${Number(result.trust_score).toFixed(2)}.`);
      setNote('');
      await onVouched();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (viewer.is_self) {
    return (
      <Section title="This is your profile">
        <p className="text-sm text-muted">
          This is how others see you. Change your details under{' '}
          <Link to="/dashboard/profile" className="font-semibold text-brand">Profile</Link>.
        </p>
      </Section>
    );
  }

  if (viewer.has_vouched) {
    return (
      <Section title="Your vouch">
        <p className="flex items-center gap-2 text-sm font-semibold text-brand">
          <BadgeCheck className="size-5" aria-hidden="true" />
          You have vouched for {first}.
        </p>
        {message && <p role="status" className="mt-2 text-sm text-muted">{message}</p>}
      </Section>
    );
  }

  if (viewer.can_vouch) {
    return (
      <Section title={`Vouch for ${first}`}>
        <p className="text-sm text-muted">
          Only vouch for someone you have really seen work. Vouches raise their trust score, and yours is on the line
          if it turns out to be a favour.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          {error && <Alert>{error}</Alert>}
          <Field
            label="How do you know them? (optional)"
            as="textarea"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. We worked on the same site in Githurai"
          />
          <Button type="submit" variant="brand" disabled={busy}>
            {busy ? 'Vouching...' : `Vouch for ${first}`}
          </Button>
          {viewer.vouches_left !== null && (
            <p className="text-xs text-muted">
              You can give {viewer.vouches_left} more {viewer.vouches_left === 1 ? 'vouch' : 'vouches'} today.
            </p>
          )}
        </form>
      </Section>
    );
  }

  return (
    <Section title="Vouching">
      <p className="text-sm text-muted">{viewer.reason}</p>
      {viewer.via_bookings && (
        <Link to="/dashboard/bookings" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand">
          Go to Bookings
        </Link>
      )}
      {viewer.role === 'client' && !viewer.via_bookings && (
        <Link to="/post-job" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand">
          Post a job to get matched
        </Link>
      )}
    </Section>
  );
}

export default function WorkerProfile() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    return api.worker(id).then(setData);
  }

  useEffect(() => {
    setLoading(true);
    setError('');
    setData(null);
    load()
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const back = (
    <Link
      to="/dashboard/workers"
      className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted transition-colors hover:bg-brand-soft hover:text-brand"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      All workers
    </Link>
  );

  if (loading) {
    return <p className="text-muted" role="status">Loading...</p>;
  }

  if (error || !data) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Alert>{error || 'We could not load that worker.'}</Alert>
      </div>
    );
  }

  const { worker, stats, reviews, vouchers, viewer } = data;

  return (
    <div className="flex flex-col gap-5">
      {back}

      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={worker.name} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{worker.name}</h1>
            <p className="capitalize text-muted">{worker.skill_category}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Location>{worker.location}</Location>
              <AvailabilityChip available={worker.is_available} />
            </div>
          </div>
          <div className="rounded-2xl bg-accent-soft px-5 py-3 text-center">
            <p className="flex items-center justify-center gap-1.5 text-2xl font-bold tabular-nums text-ink">
              <ShieldCheck className="size-5 text-accent" aria-hidden="true" />
              {worker.trust_score.toFixed(2)}
            </p>
            <p className="text-xs text-muted">Trust score</p>
          </div>
        </div>

        {worker.bio && <p className="mt-5 leading-relaxed text-muted">{worker.bio}</p>}

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Vouches" value={worker.vouch_count} />
          <Stat label="Jobs completed" value={stats.completed_jobs} />
          <Stat
            label="Average rating"
            value={stats.review_count ? `${stats.average_rating.toFixed(1)} / 5` : 'None yet'}
          />
          <Stat label="Member since" value={formatDate(worker.member_since)} />
        </div>
      </section>

      <VouchPanel worker={worker} viewer={viewer} onVouched={load} />

      <Section title={`Vouched for by ${worker.vouch_count === 1 ? '1 person' : `${worker.vouch_count} people`}`}>
        {vouchers.length === 0 ? (
          <p className="text-sm text-muted">Nobody has vouched for {worker.name?.split(' ')[0]} yet.</p>
        ) : (
          <ul className="flex flex-col">
            {vouchers.map((v, i) => (
              <li key={v.id} className={`py-3 ${i > 0 ? 'border-t border-line' : ''}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{v.name}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      v.kind === 'community figure' ? 'bg-accent-soft text-ink' : 'bg-brand-soft text-brand'
                    }`}
                  >
                    {v.kind}
                  </span>
                  <span className="text-xs text-muted">{formatDate(v.created_at)}</span>
                </div>
                {v.note && <p className="mt-1 text-sm text-muted">{v.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Reviews">
        {reviews.length === 0 ? (
          <p className="text-sm text-muted">No reviews yet.</p>
        ) : (
          <ul className="flex flex-col">
            {reviews.map((r, i) => (
              <li key={r.id} className={`py-3 ${i > 0 ? 'border-t border-line' : ''}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Stars rating={r.rating} />
                  <span className="font-semibold text-ink">{r.reviewer}</span>
                  <span className="text-xs text-muted">{formatDate(r.created_at)}</span>
                </div>
                {r.comment && <p className="mt-1 text-sm text-muted">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
