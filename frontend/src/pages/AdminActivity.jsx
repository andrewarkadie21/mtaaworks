import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../lib/api';

function formatDate(value) {
  return value
    ? new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';
}

export default function AdminActivity() {
  const [vouches, setVouches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .adminVouches()
      .then(setVouches)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Vouch activity</h1>
        <p className="mt-1 text-muted">
          The latest vouches on the platform. People who vouch for each other are marked mutual, which is worth a
          look when several of them appear together.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-muted" role="status">Loading...</p>
      ) : vouches.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-muted">
          No vouches yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {vouches.map((v) => (
            <li key={v.id} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                <span>{v.voucher.name}</span>
                <ArrowRight className="size-4 text-muted" aria-hidden="true" />
                <span>{v.vouched.name}</span>
                {v.mutual && (
                  <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-ink">Mutual</span>
                )}
              </div>
              <p className="mt-1 text-sm capitalize text-muted">
                {v.voucher.kind} vouching · {formatDate(v.created_at)}
              </p>
              {v.note && <p className="mt-2 text-sm text-muted">{v.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}