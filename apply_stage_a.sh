#!/usr/bin/env bash
# MtaaWorks Sprint II, Stage A: job posting (backend + React screens).
# Run from the repo root:  bash apply_stage_a.sh
set -e
cd "$(dirname "$0")"

if [ ! -d backend ] || [ ! -d frontend/src ]; then
  echo "Run this from the mtaaworks repo root (the folder containing backend/ and frontend/)."
  exit 1
fi

mkdir -p backend/database/migrations backend/app/Models backend/app/Http/Controllers backend/tests/Feature backend/routes
mkdir -p frontend/src/lib frontend/src/pages

# ---------------------------------------------------------------- backend
cat > backend/database/migrations/2026_10_30_000000_make_skill_category_nullable_on_job_postings_table.php << 'EOF'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_postings', function (Blueprint $table) {
            $table->string('skill_category')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('job_postings', function (Blueprint $table) {
            $table->string('skill_category')->nullable(false)->change();
        });
    }
};
EOF

cat > backend/app/Models/JobPosting.php << 'EOF'
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobPosting extends Model
{
    protected $fillable = [
        'client_id',
        'title',
        'description',
        'skill_category',
        'language',
        'location',
        'budget',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }
}
EOF

cat > backend/app/Http/Controllers/JobPostingController.php << 'EOF'
<?php

namespace App\Http\Controllers;

use App\Models\JobPosting;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class JobPostingController extends Controller
{
    public function index()
    {
        return JobPosting::where('status', 'open')->latest()->paginate(20);
    }

    public function mine(Request $request)
    {
        return JobPosting::where('client_id', $request->user()->id)->latest()->get();
    }

    public function show(JobPosting $job)
    {
        return $job;
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->role === 'client', 403, 'Only clients can post jobs.');

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:2000'],
            'language' => ['nullable', Rule::in(['en', 'sw', 'sheng'])],
            'location' => ['nullable', 'string', 'max:255'],
            'budget' => ['nullable', 'numeric', 'min:0'],
        ]);

        $job = JobPosting::create([
            'client_id' => $request->user()->id,
            'title' => $data['title'],
            'description' => $data['description'],
            'language' => $data['language'] ?? 'en',
            'location' => $data['location'] ?? null,
            'budget' => $data['budget'] ?? null,
        ]);

        return response()->json($job, 201);
    }
}
EOF

cat > backend/routes/api.php << 'EOF'
<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\JobPostingController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/jobs', [JobPostingController::class, 'index']);
    Route::get('/jobs/mine', [JobPostingController::class, 'mine']);
    Route::get('/jobs/{job}', [JobPostingController::class, 'show']);
    Route::post('/jobs', [JobPostingController::class, 'store']);
});
EOF

cat > backend/tests/Feature/JobPostingTest.php << 'EOF'
<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JobPostingTest extends TestCase
{
    use RefreshDatabase;

    private array $payload = [
        'title' => 'Leaking kitchen sink',
        'description' => 'The sink under my kitchen counter has been leaking for two days.',
        'language' => 'en',
        'location' => 'Kayole',
        'budget' => 1500,
    ];

    public function test_a_client_can_post_a_job(): void
    {
        $client = User::factory()->create(['role' => 'client']);
        Sanctum::actingAs($client);

        $this->postJson('/api/jobs', $this->payload)
            ->assertStatus(201)
            ->assertJsonFragment(['title' => 'Leaking kitchen sink']);

        $this->assertDatabaseHas('job_postings', [
            'client_id' => $client->id,
            'status' => 'open',
        ]);
    }

    public function test_a_worker_cannot_post_a_job(): void
    {
        $worker = User::factory()->create(['role' => 'worker']);
        Sanctum::actingAs($worker);

        $this->postJson('/api/jobs', $this->payload)->assertStatus(403);
    }

    public function test_a_guest_cannot_post_a_job(): void
    {
        $this->postJson('/api/jobs', $this->payload)->assertStatus(401);
    }

    public function test_job_requires_a_title(): void
    {
        $client = User::factory()->create(['role' => 'client']);
        Sanctum::actingAs($client);

        $this->postJson('/api/jobs', array_merge($this->payload, ['title' => '']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title']);
    }

    public function test_job_rejects_an_unsupported_language(): void
    {
        $client = User::factory()->create(['role' => 'client']);
        Sanctum::actingAs($client);

        $this->postJson('/api/jobs', array_merge($this->payload, ['language' => 'fr']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['language']);
    }
}
EOF

# --------------------------------------------------------------- frontend
cat > frontend/src/lib/api.js << 'EOF'
const API_BASE_URL = 'http://127.0.0.1:8000/api';

function getToken() {
  return localStorage.getItem('mtaaworks_token');
}

async function request(endpoint, options = {}) {
  const token = getToken();

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong');
    error.status = response.status;
    error.errors = data.errors || {};
    throw error;
  }

  return data;
}

export const api = {
  register: (payload) =>
    request('/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/logout', { method: 'POST' }),
  me: () => request('/me'),
  createJob: (payload) =>
    request('/jobs', { method: 'POST', body: JSON.stringify(payload) }),
  myJobs: () => request('/jobs/mine'),
  openJobs: () => request('/jobs'),
};
EOF

cat > frontend/src/pages/PostJob.jsx << 'EOF'
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../lib/api';

export default function PostJob() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    description: '',
    language: 'en',
    location: '',
    budget: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);

    const payload = {
      title: form.title,
      description: form.description,
      language: form.language,
      location: form.location.trim() === '' ? null : form.location.trim(),
      budget: form.budget === '' ? null : Number(form.budget),
    };

    try {
      await api.createJob(payload);
      navigate('/dashboard');
    } catch (err) {
      const hasFieldErrors = err.errors && Object.keys(err.errors).length > 0;
      setErrors(hasFieldErrors ? err.errors : { general: [err.message] });
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'mt-1 w-full border border-slate-300 rounded-md px-3 py-2';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-8">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white rounded-lg shadow-md p-8 space-y-4"
      >
        <h1 className="text-2xl font-semibold text-slate-800">Post a job</h1>
        <p className="text-sm text-slate-500">
          Describe what you need in your own words. English, Swahili or Sheng is fine.
        </p>

        {errors.general && (
          <p className="text-red-600 text-sm">{errors.general[0]}</p>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">Title</label>
          <input
            type="text"
            name="title"
            value={form.title}
            onChange={handleChange}
            required
            className={inputClass}
          />
          {errors.title && <p className="text-red-600 text-sm">{errors.title[0]}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            What do you need done?
          </label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            required
            rows={4}
            className={inputClass}
          />
          {errors.description && (
            <p className="text-red-600 text-sm">{errors.description[0]}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Language you wrote in
          </label>
          <select
            name="language"
            value={form.language}
            onChange={handleChange}
            className={inputClass}
          >
            <option value="en">English</option>
            <option value="sw">Swahili</option>
            <option value="sheng">Sheng / mixed</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Location (optional)
          </label>
          <input
            type="text"
            name="location"
            value={form.location}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Budget in KES (optional)
          </label>
          <input
            type="number"
            name="budget"
            min="0"
            value={form.budget}
            onChange={handleChange}
            className={inputClass}
          />
          {errors.budget && <p className="text-red-600 text-sm">{errors.budget[0]}</p>}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-slate-800 text-white rounded-md py-2 font-medium disabled:opacity-50"
        >
          {submitting ? 'Posting...' : 'Post job'}
        </button>

        <p className="text-sm text-slate-600 text-center">
          <Link to="/dashboard" className="underline">
            Back to dashboard
          </Link>
        </p>
      </form>
    </div>
  );
}
EOF

cat > frontend/src/pages/Dashboard.jsx << 'EOF'
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

function JobList({ jobs, emptyText }) {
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
            <JobList jobs={jobs} emptyText="You have not posted any jobs yet." />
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
EOF

cat > frontend/src/App.jsx << 'EOF'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import PostJob from './pages/PostJob'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/jobs/new"
        element={
          <ProtectedRoute>
            <PostJob />
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}

export default App
EOF

echo ""
echo "Done. Files written:"
echo "  backend:  migration, JobPosting model, JobPostingController, routes/api.php, JobPostingTest"
echo "  frontend: lib/api.js, pages/PostJob.jsx, pages/Dashboard.jsx, App.jsx"
echo ""
echo "Next: cd backend && php artisan migrate && php artisan test"
