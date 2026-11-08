<?php

namespace App\Http\Controllers;

use App\Models\JobPosting;
use App\Models\WorkerProfile;
use App\Services\MatchingService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class JobPostingController extends Controller
{
    public function __construct(private MatchingService $matching)
    {
    }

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

        $ranked = $this->matching->rank($job->title . '. ' . $job->description);
        if (! empty($ranked)) {
            $job->skill_category = $ranked[0]['category'];
            $job->save();
        }

        return response()->json($job, 201);
    }

    public function matches(Request $request, JobPosting $job)
    {
        abort_unless($job->client_id === $request->user()->id, 403);

        $ranked = $this->matching->rank($job->title . '. ' . $job->description);

        if (empty($ranked)) {
            return response()->json([
                'job' => $job,
                'matches' => [],
                'message' => 'The matching service is unavailable right now. Please try again shortly.',
            ]);
        }

        if (! $job->skill_category) {
            $job->skill_category = $ranked[0]['category'];
            $job->save();
        }

        $matches = collect($ranked)->take(3)->map(function ($item) {
            $workers = WorkerProfile::with('user:id,name')
                ->whereRaw('LOWER(skill_category) = ?', [strtolower($item['category'])])
                ->where('is_available', true)
                ->whereHas('user', fn ($q) => $q->whereNull('suspended_at'))
                ->orderByDesc('trust_score')
                ->limit(5)
                ->get()
                ->map(fn ($profile) => [
                    'worker_profile_id' => $profile->id,
                    'worker_id' => $profile->user_id,
                    'name' => $profile->user?->name,
                    'trust_score' => $profile->trust_score,
                    'vouch_count' => $profile->vouch_count,
                    'location' => $profile->location,
                    'bio' => $profile->bio,
                ]);

            return [
                'category' => $item['category'],
                'score' => $item['score'],
                'workers' => $workers,
            ];
        })->values();

        return response()->json([
            'job' => $job,
            'matches' => $matches,
            'message' => null,
        ]);
    }
}
