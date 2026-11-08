import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Clock, Languages, ShieldCheck, Star, ThumbsUp, TrendingUp, XCircle } from 'lucide-react';
import { api } from '../lib/api';
import { CHART_AMBER, CHART_GREEN, Meter, Panel } from '../components/AdminBits';

const LANGUAGE_NAMES = { en: 'English', sw: 'Kiswahili', sheng: 'Sheng' };

function Kpi({ label, value, hint, Icon }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{label}</p>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}

function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted" aria-label="Legend">
      {items.map(({ label, color }) => (
        <li key={label} className="inline-flex items-center gap-2">
          <span className="size-3 rounded-sm" style={{ backgroundColor: color }} aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  );
}

function percent(value) {
  return value === null || value === undefined ? 'Not enough data' : `${value}%`;
}

function Funnel({ steps }) {
  const first = steps[0]?.count ?? 0;

  return (
    <ol className="flex flex-col gap-4">
      {steps.map((step, i) => {
        const share = first > 0 ? Math.round((step.count / first) * 100) : 0;
        const dropped = i > 0 ? steps[i - 1].count - step.count : 0;
        return (
          <li key={step.key}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold text-ink">{step.label}</p>
              <p className="text-sm text-muted">{first > 0 ? `${share}% of jobs posted` : ''}</p>
            </div>
            <div className="mt-1.5">
              <Meter value={step.count} max={first} label={`${step.label}: ${step.count}`} />
            </div>
            {i > 0 && dropped > 0 && (
              <p className="mt-1 text-xs text-muted">
                {dropped} {dropped === 1 ? 'job' : 'jobs'} did not get this far
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function PairedBars({ rows, a, b }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r[a.key], r[b.key]]));

  return (
    <div className="flex flex-col gap-5">
      <Legend items={[{ label: a.label, color: CHART_GREEN }, { label: b.label, color: CHART_AMBER }]} />
      <ul className="flex flex-col gap-5">
        {rows.map((row) => (
          <li key={row.name}>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-ink">{row.name}</p>
              {row.flag && (
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-ink">{row.flag}</span>
              )}
            </div>
            <div className="mt-1.5 flex flex-col gap-1.5">
              <Meter value={row[a.key]} max={max} color={CHART_GREEN} label={`${row.name}, ${a.label}: ${row[a.key]}`} />
              <Meter value={row[b.key]} max={max} color={CHART_AMBER} label={`${row.name}, ${b.label}: ${row[b.key]}`} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Histogram({ labels, values }) {
  const max = Math.max(1, ...values);

  return (
    <div className="flex h-44 items-end gap-2 sm:gap-3">
      {values.map((value, i) => (
        <div key={labels[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className="text-sm font-semibold tabular-nums text-ink">{value}</span>
          <div
            className="w-full max-w-14 rounded-t-md"
            style={{
              height: `${(value / max) * 100}%`,
              minHeight: value > 0 ? 3 : 0,
              backgroundColor: CHART_GREEN,
            }}
            role="img"
            aria-label={`Trust ${labels[i]}: ${value} workers`}
          />
          <span className="text-center text-[10px] leading-tight text-muted sm:text-xs">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

export default function AdminAnalytics() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .adminInsights()
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
        {error}
      </p>
    );
  }

  if (!data) {
    return <p className="text-muted" role="status">Loading...</p>;
  }

  const { funnel, rates, categories, languages, trust, ratings } = data;

  const categoryRows = categories.map((c) => ({
    name: c.category,
    jobs: c.jobs,
    workers: c.workers,
    flag: c.jobs > c.workers ? 'Needs more workers' : null,
  }));

  const languageKeys = Array.from(new Set([...Object.keys(languages.jobs), ...Object.keys(languages.people)]));
  const languageRows = languageKeys.map((key) => ({
    name: LANGUAGE_NAMES[key] || key,
    jobs: Number(languages.jobs[key] ?? 0),
    people: Number(languages.people[key] ?? 0),
  }));

  const noJobs = funnel[0].count === 0;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Analytics</h1>
        <p className="mt-1 text-muted">
          How well MtaaWorks turns jobs into finished work, where people are short, and how trust is spread.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Acceptance rate"
          value={percent(rates.acceptance)}
          hint="Answered requests that a worker accepted"
          Icon={ThumbsUp}
        />
        <Kpi
          label="Completion rate"
          value={percent(rates.completion)}
          hint="Accepted jobs that were finished"
          Icon={TrendingUp}
        />
        <Kpi
          label="Time to finish"
          value={rates.average_hours_to_complete === null ? 'Not enough data' : `${rates.average_hours_to_complete} h`}
          hint="Average, from request to completion"
          Icon={Clock}
        />
        <Kpi label="Cancelled requests" value={rates.cancelled} hint="Withdrawn or declined" Icon={XCircle} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="From job to finished work" Icon={Briefcase} note="How many jobs reach each stage.">
          {noJobs ? (
            <p className="rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted">
              No jobs have been posted yet.
            </p>
          ) : (
            <Funnel steps={funnel} />
          )}
        </Panel>

        <Panel title="Demand and supply by skill" Icon={Briefcase} note="Jobs asked for against workers who offer the skill.">
          {categoryRows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted">No data yet.</p>
          ) : (
            <PairedBars rows={categoryRows} a={{ key: 'jobs', label: 'Jobs' }} b={{ key: 'workers', label: 'Workers' }} />
          )}
        </Panel>

        <Panel title="Trust scores" Icon={ShieldCheck} note={`Average ${trust.average.toFixed(2)} across active workers.`}>
          {trust.buckets.every((n) => n === 0) ? (
            <p className="rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted">No workers yet.</p>
          ) : (
            <Histogram labels={trust.labels} values={trust.buckets} />
          )}

          {trust.top.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-ink">Most trusted workers</h3>
              <ol className="mt-2">
                {trust.top.map((w, i) => (
                  <li key={`${w.name}-${i}`} className={`flex items-center justify-between gap-3 py-2.5 ${i > 0 ? 'border-t border-line' : ''}`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{i + 1}. {w.name}</p>
                      <p className="text-xs text-muted"><span className="capitalize">{w.skill_category}</span> · {w.vouch_count} vouches</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums text-ink">
                      <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
                      {w.trust_score.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel
            title="Ratings"
            Icon={Star}
            note={ratings.total ? `${ratings.average.toFixed(1)} out of 5, from ${ratings.total} ${ratings.total === 1 ? 'review' : 'reviews'}.` : 'No reviews yet.'}
          >
            <ul className="flex flex-col gap-2.5">
              {[5, 4, 3, 2, 1].map((star) => (
                <li key={star} className="flex items-center gap-3">
                  <span className="w-12 shrink-0 text-sm text-muted">{star} {star === 1 ? 'star' : 'stars'}</span>
                  <div className="flex-1">
                    <Meter value={ratings.distribution[star - 1]} max={Math.max(1, ...ratings.distribution)} label={`${star} stars: ${ratings.distribution[star - 1]}`} />
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Languages" Icon={Languages} note="The language jobs are written in, and the language people prefer.">
            {languageRows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted">No data yet.</p>
            ) : (
              <PairedBars rows={languageRows} a={{ key: 'jobs', label: 'Jobs' }} b={{ key: 'people', label: 'People' }} />
            )}
          </Panel>
        </div>
      </div>

      <p className="text-sm text-muted">
        Want the people behind these numbers? <Link to="/admin/users" className="font-semibold text-brand">Open the user list</Link>.
      </p>
    </div>
  );
}
