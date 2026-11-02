import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

function JobList({ jobs, emptyText, showMatches }) {
  if (jobs.length === 0) {
    return <p className="text-slate-500 text-sm">{emptyText}</p>;
  }
  return (
    <ul className="space-y-3">
      {jobs.map((job) => (
        <li key={job.id} className="border border-slate-200 rounded-md p-3">
          <p className="font-medium text-slate-800">{job.title}</p>
          <p className="text-sm text-slate-600">{job.description}</p>
          <p className="text-xs text-slate-400 mt-1">
            {job.location ? `${job.location} · ` : ''}
            {job.budget ? `KES ${job.budget} · ` : ''}
            {job.status}
            {job.skill_category ? ` · ${job.skill_category}` : ''}
          </p>
          {showMatches && (
            <Link
              to={`/jobs/${job.id}/matches`}
              className="text-sm text-slate-800 underline mt-2 inline-block"
            >
              View matches
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [jobs, setJobs] = useState([]);
  const isClient = user?.role === 'client';
  const isWorker = user?.role === 'worker';

  useEffect(() => {
    if (isClient) {
      api.myJobs().then(setJobs).catch(() => setJobs([]));
    } else if (isWorker) {
      api
        .openJobs()
        .then((page) => setJobs(page.data || []))
        .catch(() => setJobs([]));
    }
  }, [isClient, isWorker]);

  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-md p-8 space-y-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-semibold text-slate-800">
              Welcome, {user?.name}
            </h1>
            <p className="text-slate-500 capitalize">{user?.role}</p>
          </div>
          <button onClick={logout} className="text-sm text-slate-600 underline">
            Log out
          </button>
        </div>

        {isWorker && user?.worker_profile && (
          <div className="border-t pt-4 space-y-2">
            <p>
              <span className="font-medium">Skill category:</span>{' '}
              {user.worker_profile.skill_category}
            </p>
            <p>
              <span className="font-medium">Trust score:</span>{' '}
              {user.worker_profile.trust_score}
            </p>
          </div>
        )}

        {isClient && (
          <div className="border-t pt-4 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-medium text-slate-800">Your jobs</h2>
              <Link
                to="/jobs/new"
                className="bg-slate-800 text-white text-sm rounded-md px-4 py-2"
              >
                Post a job
              </Link>
            </div>
            <JobList
              jobs={jobs}
              emptyText="You have not posted any jobs yet."
              showMatches
            />
          </div>
        )}

        {isWorker && (
          <div className="border-t pt-4 space-y-4">
            <h2 className="text-lg font-medium text-slate-800">Open jobs</h2>
            <JobList jobs={jobs} emptyText="No open jobs right now." />
          </div>
        )}
      </div>
    </div>
  );
}
