import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';

const RANK_LABELS = ['Best match', '2nd match', '3rd match'];

export default function MatchResults() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .jobMatches(id)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <Link to="/dashboard" className="text-sm text-slate-600 underline">
          Back to dashboard
        </Link>

        {loading && <p className="text-slate-500">Finding the best matches...</p>}
        {error && <p className="text-red-600">{error}</p>}

        {data && (
          <>
            <div className="bg-white rounded-lg shadow-md p-6">
              <h1 className="text-xl font-semibold text-slate-800">{data.job.title}</h1>
              <p className="text-slate-600 mt-1">{data.job.description}</p>
              <p className="text-xs text-slate-400 mt-2">
                {data.job.location ? `${data.job.location} · ` : ''}
                {data.job.budget ? `KES ${data.job.budget}` : ''}
              </p>
            </div>

            {data.message && <p className="text-amber-700">{data.message}</p>}

            {data.matches.map((match, index) => (
              <div key={match.category} className="bg-white rounded-lg shadow-md p-6">
                <div className="flex justify-between items-baseline">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      {RANK_LABELS[index]}
                    </p>
                    <h2 className="text-lg font-medium text-slate-800">
                      {match.category}
                    </h2>
                  </div>
                  <p className="text-sm text-slate-500">
                    Similarity {Number(match.score).toFixed(2)}
                  </p>
                </div>

                {match.workers.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-3">
                    No available workers in this category yet.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {match.workers.map((worker) => (
                      <li
                        key={worker.worker_profile_id}
                        className="border border-slate-200 rounded-md p-3 flex justify-between"
                      >
                        <div>
                          <p className="font-medium text-slate-800">{worker.name}</p>
                          <p className="text-xs text-slate-400">
                            {worker.location || 'Location not set'}
                          </p>
                        </div>
                        <div className="text-right text-sm text-slate-600">
                          <p>Trust {Number(worker.trust_score).toFixed(2)}</p>
                          <p className="text-xs text-slate-400">
                            {worker.vouch_count} vouches
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
