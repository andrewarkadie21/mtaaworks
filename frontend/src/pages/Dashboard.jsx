import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-md p-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-800">
              Welcome, {user?.name}
            </h1>
            <p className="text-slate-500 capitalize">{user?.role}</p>
          </div>
          <button
            onClick={logout}
            className="text-sm text-slate-600 underline"
          >
            Log out
          </button>
        </div>

        {user?.role === 'worker' && user?.worker_profile && (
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
      </div>
    </div>
  );
}