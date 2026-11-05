import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import BookingCard from '../components/BookingCard';

export default function Bookings() {
  const { user } = useAuth();
  const role = user?.role === 'worker' ? 'worker' : 'client';

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .bookings()
      .then(setBookings)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function replace(updated) {
    setBookings((list) => list.map((b) => (b.id === updated.id ? updated : b)));
  }

  const groups = [
    { status: 'pending', title: role === 'worker' ? 'New requests' : 'Pending requests' },
    { status: 'confirmed', title: 'In progress' },
    { status: 'completed', title: 'Completed' },
    { status: 'cancelled', title: 'Cancelled' },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Bookings</h1>
        <p className="mt-1 text-muted">
          {role === 'worker'
            ? 'Requests from clients and the jobs you have done.'
            : 'Your requests to workers and your completed jobs.'}
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-muted" role="status">Loading...</p>
      ) : bookings.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-muted">
          {role === 'worker' ? (
            'No requests yet. Keep your profile complete and stay available to get matched.'
          ) : (
            <>
              No requests yet.{' '}
              <Link to="/post-job" className="font-semibold text-brand hover:underline">
                Post a job
              </Link>{' '}
              and pick a worker from your matches.
            </>
          )}
        </p>
      ) : (
        groups.map(({ status, title }) => {
          const items = bookings.filter((b) => b.status === status);
          if (items.length === 0) return null;
          return (
            <section key={status} aria-label={title} className="flex flex-col gap-3">
              <h2 className="font-semibold text-ink">
                {title} <span className="text-muted">({items.length})</span>
              </h2>
              <div className="flex flex-col gap-3">
                {items.map((booking) => (
                  <BookingCard key={booking.id} booking={booking} role={role} onChange={replace} />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}