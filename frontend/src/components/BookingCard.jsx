import { useState } from 'react';
import { MapPin, ShieldCheck, Star } from 'lucide-react';
import { api } from '../lib/api';
import { Alert, Button, Field } from './ui';

const STATUS_LABEL = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function Stars({ value }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`size-4 ${n <= value ? 'fill-accent text-accent' : 'text-line'}`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function StarPicker({ value, onChange }) {
  return (
    <div className="flex gap-1" role="group" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className="flex size-11 items-center justify-center rounded-xl transition-colors hover:bg-accent-soft"
        >
          <Star
            className={`size-6 ${n <= value ? 'fill-accent text-accent' : 'text-muted'}`}
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  );
}

function RateForm({ booking, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (rating === 0) {
      setError('Please choose a star rating.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      onDone(await api.reviewBooking(booking.id, { rating, comment }));
    } catch (err) {
      setError(err.errors?.rating?.[0] || err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-xl bg-bg p-4">
      <p className="font-semibold text-ink">How was {booking.worker.name}&apos;s work?</p>
      <StarPicker value={rating} onChange={setRating} />
      <Field
        label="Comment (optional)"
        as="textarea"
        rows={3}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="What went well?"
        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink"
      />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" variant="brand" disabled={saving}>
        {saving ? 'Saving...' : 'Submit rating'}
      </Button>
    </form>
  );
}

function VouchForm({ booking, onDone }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      onDone(await api.vouchBooking(booking.id, { relationship_note: note }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-xl bg-bg p-4">
      <p className="font-semibold text-ink">Vouch for {booking.worker.name}</p>
      <p className="text-sm text-muted">
        A vouch tells your neighbours you trust this person. You can vouch for a worker once.
      </p>
      <Field
        label="How do you know them? (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="e.g. Fixed my kitchen tap"
      />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" variant="brand" disabled={saving}>
        {saving ? 'Saving...' : 'Vouch'}
      </Button>
    </form>
  );
}

export default function BookingCard({ booking, role, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [panel, setPanel] = useState(null);

  const isWorker = role === 'worker';
  const { job, worker, client, review } = booking;
  const otherName = isWorker ? client.name : worker.name;

  async function act(fn) {
    setBusy(true);
    setError('');
    try {
      onChange(await fn(booking.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function done(updated) {
    setPanel(null);
    onChange(updated);
  }

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-ink">{job.title}</h3>
          <p className="text-sm text-muted">
            {isWorker ? 'Client' : 'Worker'}: <span className="font-semibold text-ink">{otherName}</span>
          </p>
        </div>
        <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
          {STATUS_LABEL[booking.status] || booking.status}
        </span>
      </div>

      <p className="line-clamp-3 text-sm leading-relaxed text-muted">{job.description}</p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        {job.location && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden="true" />
            {job.location}
          </span>
        )}
        {job.budget && <span>KES {job.budget}</span>}
        {!isWorker && worker.vouch_count !== null && (
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="size-3.5 text-accent" aria-hidden="true" />
            {worker.vouch_count} vouches
          </span>
        )}
      </div>

      {error && <Alert>{error}</Alert>}

      {isWorker && booking.status === 'pending' && (
        <div className="flex flex-wrap gap-2">
          <Button variant="brand" disabled={busy} onClick={() => act(api.acceptBooking)}>
            Accept
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => act(api.declineBooking)}>
            Decline
          </Button>
        </div>
      )}

      {isWorker && booking.status === 'confirmed' && (
        <Button variant="brand" disabled={busy} onClick={() => act(api.completeBooking)} className="self-start">
          Mark as completed
        </Button>
      )}

      {isWorker && booking.status === 'completed' && (
        <div className="rounded-xl bg-bg px-4 py-3 text-sm text-muted">
          {review ? (
            <div className="flex flex-col gap-1">
              <span className="inline-flex items-center gap-2 font-semibold text-ink">
                Client rating <Stars value={review.rating} />
              </span>
              {review.comment && <span>{review.comment}</span>}
            </div>
          ) : (
            'Waiting for the client to rate this job.'
          )}
        </div>
      )}

      {!isWorker && (booking.status === 'pending' || booking.status === 'confirmed') && (
        <Button variant="outline" disabled={busy} onClick={() => act(api.cancelBooking)} className="self-start">
          Cancel request
        </Button>
      )}

      {!isWorker && booking.status === 'completed' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {review ? (
              <span className="inline-flex min-h-12 items-center gap-2 text-sm font-semibold text-ink">
                You rated <Stars value={review.rating} />
              </span>
            ) : (
              <Button variant="outline" onClick={() => setPanel(panel === 'rate' ? null : 'rate')}>
                Rate worker
              </Button>
            )}

            {booking.vouched ? (
              <span className="inline-flex min-h-12 items-center gap-2 text-sm font-semibold text-brand">
                <ShieldCheck className="size-4" aria-hidden="true" />
                You vouched for {worker.name}
              </span>
            ) : (
              <Button variant="outline" onClick={() => setPanel(panel === 'vouch' ? null : 'vouch')}>
                Vouch
              </Button>
            )}
          </div>

          {review?.comment && <p className="text-sm text-muted">&ldquo;{review.comment}&rdquo;</p>}
          {panel === 'rate' && !review && <RateForm booking={booking} onDone={done} />}
          {panel === 'vouch' && !booking.vouched && <VouchForm booking={booking} onDone={done} />}
        </div>
      )}
    </article>
  );
}