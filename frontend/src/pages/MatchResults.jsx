import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';

const RANK_LABELS = ['Best match', '2nd match', '3rd match'];

const SORTS = [
  { value: 'best', label: 'Best overall' },
  { value: 'closest', label: 'Closest' },
  { value: 'top', label: 'Top rated' },
];

function distanceText(km) {
  if (km === null || km === undefined) return null;
  return km < 1 ? 'Less than 1 km away' : `${km.toFixed(1)} km away`;
}

export default function MatchResults() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);
  const [requesting, setRequesting] = useState(null);
  const [requestError, setRequestError] = useState('');
  const [sort, setSort] = useState('best');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .jobMatches(id, sort)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));

    api
      .bookings()
      .then((list) =>
        setActive(
          list.find(
            (b) => b.job.id === Number(id) && ['pending', 'confirmed'].includes(b.status)
          ) || null
        )
      )
      .catch(() => {});
  }, [id, sort]);

  async function requestWorker(worker) {
    setRequesting(worker.worker_id);
    setRequestError('');
    try {
      setActive(await api.requestWorker(id, worker.worker_id));
    } catch (err) {
      setRequestError(err.message);
    } finally {
      setRequesting(null);
    }
  }

  return (
    <div className="min-h-svh bg-[#faf7f2] px-4 py-5 text-[#1c1917] sm:px-6 sm:py-8">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <Link
          to="/dashboard"
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#57534e] transition-colors hover:bg-[#e3efe8] hover:text-[#0f5132] focus-visible:outline-2 focus-visible:outline-[#0f5132]"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to dashboard
        </Link>

        <header className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#0f5132] text-white">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#0f5132]">Mtaa match</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Trusted people for your job</h1>
          </div>
        </header>

        {loading && !data && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#e7e2d9] bg-white p-5 text-[#57534e]" role="status">
            <span className="size-5 animate-spin rounded-full border-2 border-[#e3efe8] border-t-[#0f5132]" aria-hidden="true" />
            Finding the best matches...
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-2xl border border-[#b42318]/30 bg-[#b42318]/10 p-4 text-sm text-[#b42318]">
            {error}
          </p>
        )}

        {data && (
          <>
            <section className="rounded-2xl border border-[#e7e2d9] bg-white p-5 shadow-[0_8px_30px_rgba(28,25,23,0.05)] sm:p-6" aria-labelledby="job-title">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#a8a29e]">Your request</p>
                  <h2 id="job-title" className="text-xl font-bold">{data.job.title}</h2>
                </div>
                {data.job.budget && <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-sm font-bold text-[#1c1917]">KES {data.job.budget}</span>}
              </div>
              <p className="mt-3 leading-relaxed text-[#57534e]">{data.job.description}</p>
              {data.job.location && (
                <div className="mt-4 flex flex-wrap gap-3 text-sm text-[#57534e]">
                  <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 text-[#0f5132]" aria-hidden="true" />{data.job.location}</span>
                </div>
              )}
            </section>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort workers">
              <span className="text-sm font-semibold text-[#57534e]">Sort by</span>
              {SORTS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSort(option.value)}
                  aria-pressed={sort === option.value}
                  className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f5132] ${
                    sort === option.value
                      ? 'border-[#0f5132] bg-[#0f5132] text-white'
                      : 'border-[#e7e2d9] bg-white text-[#1c1917] hover:bg-[#e3efe8]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {!data.job_location_known && (
              <p className="rounded-xl bg-[#fef3c7] px-4 py-3 text-sm text-[#57534e]">
                This job has no area set, so workers are ranked by trust only. Post jobs with an area to see who is closest.
              </p>
            )}

            {data.message && <p className="rounded-xl bg-[#fef3c7] px-4 py-3 text-sm text-[#57534e]">{data.message}</p>}

            {active && (
              <p role="status" className="rounded-xl bg-[#e3efe8] px-4 py-3 text-sm text-[#0f5132]">
                Request sent to <strong>{active.worker.name}</strong> ({active.status}). Track it under{' '}
                <Link to="/dashboard/bookings" className="font-semibold underline">Bookings</Link>.
              </p>
            )}

            {requestError && (
              <p role="alert" className="rounded-xl border border-[#b42318]/30 bg-[#b42318]/10 px-4 py-3 text-sm text-[#b42318]">
                {requestError}
              </p>
            )}

            <div className="flex flex-col gap-4">
              {data.matches.map((match, index) => (
                <section key={match.category} className="rounded-2xl border border-[#e7e2d9] bg-white p-5 shadow-[0_8px_30px_rgba(28,25,23,0.05)] sm:p-6" aria-labelledby={`match-${index}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0f5132]">{RANK_LABELS[index] || 'Match'}</p>
                      <h2 id={`match-${index}`} className="mt-1 text-lg font-bold capitalize">{match.category}</h2>
                    </div>
                  </div>

                  {match.workers.length === 0 ? (
                    <p className="mt-5 rounded-xl bg-[#faf7f2] px-4 py-3 text-sm text-[#57534e]">No available workers in this category yet.</p>
                  ) : (
                    <ul className="mt-4 flex flex-col gap-3">
                      {match.workers.map((worker) => (
                        <li key={worker.worker_profile_id} className="flex flex-col gap-3 rounded-xl border border-[#e7e2d9] p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-bold">{worker.name}</p>
                              <p className="mt-1 inline-flex items-center gap-1 text-sm text-[#57534e]"><MapPin className="size-3.5" aria-hidden="true" />{worker.location || 'Location not set'}{distanceText(worker.distance_km) && <span className="font-semibold text-[#0f5132]"> · {distanceText(worker.distance_km)}</span>}</p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="inline-flex items-center gap-1 text-sm font-semibold"><ShieldCheck className="size-4 text-[#f59e0b]" aria-hidden="true" />{Number(worker.trust_score).toFixed(2)}</p>
                              <p className="text-xs text-[#a8a29e]">{worker.vouch_count} vouches</p>
                            </div>
                          </div>
                          {worker.bio && <p className="text-sm leading-relaxed text-[#57534e]">{worker.bio}</p>}
                          {!active && (
                            <button
                              type="button"
                              disabled={requesting !== null}
                              onClick={() => requestWorker(worker)}
                              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0f5132] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0b3f27] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f5132] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {requesting === worker.worker_id ? 'Sending...' : `Request ${worker.name?.split(' ')[0]}`}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}