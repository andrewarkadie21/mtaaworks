import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

export default function Jobs() {
  const { user } = useAuth();
  const isWorker = user?.role === 'worker';

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    const load = isWorker ? api.openJobs().then((res) => res.data || []) : api.myJobs();

    load
      .then(setJobs)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [isWorker]);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">{isWorker ? 'Find work' : 'My jobs'}</h1>
        <p className="mt-1 text-muted">
          {isWorker ? 'Open jobs posted by clients.' : 'Jobs you have posted. Open one to see its matches.'}
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-muted" role="status">Loading...</p>
      ) : jobs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-muted">
          {isWorker ? 'There are no open jobs right now.' : 'You have not posted a job yet.'}
          {!isWorker && (
            <>
              {' '}
              <Link to="/post-job" className="font-semibold text-brand hover:underline">
                Post your first job
              </Link>
            </>
          )}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {jobs.map((job) => (
            <li key={job.id} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h2 className="min-w-0 font-bold text-ink">{job.title}</h2>
                <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold capitalize text-brand">
                  {isWorker ? job.skill_category || 'general' : job.status}
                </span>
              </div>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{job.description}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                {job.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" aria-hidden="true" />
                    {job.location}
                  </span>
                )}
                {job.budget && <span>KES {job.budget}</span>}
                <span>{formatDate(job.created_at)}</span>
              </div>
              {!isWorker && job.status === 'open' && (
                <Link
                  to={`/jobs/${job.id}/matches`}
                  className="mt-4 inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-fg transition-colors hover:bg-brand-hover"
                >
                  View matches
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}