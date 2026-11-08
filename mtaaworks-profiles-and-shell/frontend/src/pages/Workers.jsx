import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { Alert, Button, Field } from '../components/ui';
import { Avatar, AvailabilityChip, Location, TrustScore } from '../components/WorkerBits';

function WorkerCard({ worker }) {
  return (
    <li>
      <Link
        to={`/dashboard/workers/${worker.worker_id}`}
        className="flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-brand hover:bg-brand-soft/40"
      >
        <div className="flex items-start gap-3">
          <Avatar name={worker.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-ink">{worker.name}</p>
            <p className="text-sm capitalize text-muted">{worker.skill_category}</p>
          </div>
          <div className="shrink-0 text-right">
            <TrustScore score={worker.trust_score} />
            <p className="text-xs text-muted">{worker.vouch_count} {worker.vouch_count === 1 ? 'vouch' : 'vouches'}</p>
          </div>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <Location>{worker.location}</Location>
          <AvailabilityChip available={worker.is_available} />
        </div>
      </Link>
    </li>
  );
}

export default function Workers() {
  const [searchParams] = useSearchParams();
  const urlTerm = searchParams.get('q') || '';
  const [filters, setFilters] = useState({ q: urlTerm, skill: '', sort: 'trust', available: true });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);

  // The search box in the top bar arrives here as ?q=
  useEffect(() => {
    setFilters((current) => (current.q === urlTerm ? current : { ...current, q: urlTerm }));
    setApplied((current) => (current.q === urlTerm ? current : { ...current, q: urlTerm }));
    setPage(1);
  }, [urlTerm]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .workers({ ...applied, available: applied.available ? 1 : '', page })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [applied, page]);

  function handleChange(e) {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    const next = { ...filters, [e.target.name]: value };
    setFilters(next);
    if (e.target.name !== 'q') {
      setPage(1);
      setApplied(next);
    }
  }

  function handleSearch(e) {
    e.preventDefault();
    setPage(1);
    setApplied(filters);
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Workers</h1>
        <p className="mt-1 text-muted">
          Find people in your mtaa by skill or area. Open a profile to see who has vouched for them.
        </p>
      </header>

      <form onSubmit={handleSearch} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <Field
          label="Search by name, skill or area"
          type="search"
          name="q"
          value={filters.q}
          onChange={handleChange}
          placeholder="e.g. plumber, Kibera, Wanjiru"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Skill" as="select" name="skill" value={filters.skill} onChange={handleChange}>
            <option value="">All skills</option>
            {(data?.skills || []).map((skill) => (
              <option key={skill} value={skill}>
                {skill.charAt(0).toUpperCase() + skill.slice(1)}
              </option>
            ))}
          </Field>
          <Field label="Sort by" as="select" name="sort" value={filters.sort} onChange={handleChange}>
            <option value="trust">Highest trust score</option>
            <option value="vouches">Most vouches</option>
            <option value="newest">Newest members</option>
          </Field>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-ink">
          <input
            type="checkbox"
            name="available"
            checked={filters.available}
            onChange={handleChange}
            className="size-5 accent-[#0f5132]"
          />
          <span className="font-semibold">Only people available for work</span>
        </label>
        <Button type="submit" variant="brand">Search</Button>
      </form>

      {error && <Alert>{error}</Alert>}

      {loading && !data ? (
        <p className="text-muted" role="status">Loading...</p>
      ) : data && data.data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-muted">
          No workers match that. Try a different word or clear the filters.
        </p>
      ) : (
        data && (
          <>
            <p className="text-sm text-muted">
              {data.total} {data.total === 1 ? 'worker' : 'workers'} found
            </p>
            <ul className={`grid gap-3 sm:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
              {data.data.map((worker) => (
                <WorkerCard key={worker.worker_id} worker={worker} />
              ))}
            </ul>

            {data.last_page > 1 && (
              <div className="flex items-center justify-between gap-3">
                <Button variant="outline" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <span className="text-sm text-muted">
                  Page {data.current_page} of {data.last_page}
                </span>
                <Button variant="outline" disabled={page >= data.last_page || loading} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
