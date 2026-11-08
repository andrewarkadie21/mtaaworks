import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Alert, Button, Field } from '../components/ui';

function formatDate(value) {
  return value
    ? new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
}

function Badge({ children, tone = 'plain' }) {
  const tones = {
    plain: 'bg-brand-soft text-brand',
    warn: 'bg-accent-soft text-ink',
    danger: 'bg-danger/10 text-danger',
  };
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${tones[tone]}`}>{children}</span>
  );
}

function UserCard({ user, selfId, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');

  const suspended = Boolean(user.suspended_at);
  const canManage = user.role !== 'admin' && user.id !== selfId;

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      onChange(await action());
      setAsking(false);
      setReason('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleCommunityFigure() {
    setBusy(true);
    setError('');
    try {
      const result = await api.adminCommunityFigure(user.id, !user.is_community_figure);
      onChange({ ...user, is_community_figure: result.is_community_figure });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-ink">{user.name}</h3>
          <p className="break-all text-sm text-muted">{user.email}</p>
          {user.phone && <p className="text-sm text-muted">{user.phone}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>{user.role}</Badge>
          {user.is_community_figure && <Badge tone="warn">Community figure</Badge>}
          {suspended && <Badge tone="danger">Suspended</Badge>}
        </div>
      </div>

      {user.worker && (
        <p className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="capitalize">{user.worker.skill_category}</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="size-3.5 text-accent" aria-hidden="true" />
            Trust {user.worker.trust_score.toFixed(2)}
          </span>
          <span>{user.worker.vouch_count} vouches</span>
        </p>
      )}

      <p className="text-xs text-muted">Joined {formatDate(user.created_at)}</p>

      {suspended && (
        <p className="rounded-xl bg-bg px-4 py-3 text-sm text-muted">
          Suspended on {formatDate(user.suspended_at)}
          {user.suspension_reason ? `: ${user.suspension_reason}` : '.'}
        </p>
      )}

      {error && <Alert>{error}</Alert>}

      {canManage && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {suspended ? (
              <Button
                variant="brand"
                disabled={busy}
                onClick={() => run(() => api.adminSuspend(user.id, { suspended: false }))}
              >
                Reinstate
              </Button>
            ) : (
              <Button variant="outline" disabled={busy} onClick={() => setAsking(!asking)}>
                Suspend
              </Button>
            )}

            {!suspended && (
              <Button variant="outline" disabled={busy} onClick={toggleCommunityFigure}>
                {user.is_community_figure ? 'Remove community figure' : 'Verify as community figure'}
              </Button>
            )}
          </div>

          {asking && !suspended && (
            <div className="flex flex-col gap-3 rounded-xl bg-bg p-4">
              <Field
                label="Reason for suspending (shown to admins only)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Fake reviews"
              />
              <p className="text-sm text-muted">
                They will be signed out and cannot log in. Their vouches stop counting.
              </p>
              <Button
                variant="brand"
                disabled={busy}
                onClick={() => run(() => api.adminSuspend(user.id, { suspended: true, reason }))}
              >
                {busy ? 'Suspending...' : 'Confirm suspension'}
              </Button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [searchParams] = useSearchParams();
  const fromUrl = {
    search: searchParams.get('search') || '',
    role: searchParams.get('role') || '',
    status: searchParams.get('status') || '',
  };
  const urlKey = `${fromUrl.search}|${fromUrl.role}|${fromUrl.status}`;
  const [filters, setFilters] = useState(fromUrl);
  const [applied, setApplied] = useState(fromUrl);
  const [page, setPage] = useState(1);

  // The top bar search and links from other pages arrive as URL parameters.
  useEffect(() => {
    setFilters(fromUrl);
    setApplied(fromUrl);
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlKey]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .adminUsers({ ...applied, page })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [applied, page]);

  function handleChange(e) {
    const next = { ...filters, [e.target.name]: e.target.value };
    setFilters(next);
    if (e.target.name !== 'search') {
      setPage(1);
      setApplied(next);
    }
  }

  function handleSearch(e) {
    e.preventDefault();
    setPage(1);
    setApplied(filters);
  }

  function replace(updated) {
    setData((current) => ({
      ...current,
      data: current.data.map((u) => (u.id === updated.id ? updated : u)),
    }));
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Users</h1>
        <p className="mt-1 text-muted">Search people, suspend accounts that break the rules, and verify community figures.</p>
      </header>

      <form onSubmit={handleSearch} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <Field
          label="Search by name or email"
          type="search"
          name="search"
          value={filters.search}
          onChange={handleChange}
          placeholder="e.g. wanjiru"
        />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Role" as="select" name="role" value={filters.role} onChange={handleChange}>
            <option value="">All roles</option>
            <option value="client">Clients</option>
            <option value="worker">Workers</option>
            <option value="admin">Administrators</option>
          </Field>
          <Field label="Status" as="select" name="status" value={filters.status} onChange={handleChange}>
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Field>
        </div>
        <Button type="submit" variant="brand">Search</Button>
      </form>

      {error && <Alert>{error}</Alert>}

      {loading && !data ? (
        <p className="text-muted" role="status">Loading...</p>
      ) : data && data.data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-muted">
          No users match those filters.
        </p>
      ) : (
        data && (
          <>
            <p className="text-sm text-muted">{data.total} {data.total === 1 ? 'person' : 'people'} found</p>
            <div className="flex flex-col gap-3">
              {data.data.map((u) => (
                <UserCard key={u.id} user={u} selfId={me?.id} onChange={replace} />
              ))}
            </div>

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