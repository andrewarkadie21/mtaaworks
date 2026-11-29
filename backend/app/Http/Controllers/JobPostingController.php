<?php

namespace App\Http\Controllers;

use App\Models\JobPosting;
use App\Models\WorkerProfile;
use App\Services\LocationService;
use App\Services\MatchingService;
use App\Services\WorkerRanker;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class JobPostingController extends Controller
{
    public function __construct(
        private MatchingService $matching,
        private WorkerRanker $ranker,
        private LocationService $locations,
    ) {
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

    /**
     * GET /api/jobs/{job}/matches?sort=best|closest|top
     *
     * The ML service picks the likely skill categories. Inside each category, workers are
     * ranked by trust and closeness to the job's area (see WorkerRanker).
     */
    public function matches(Request $request, JobPosting $job)
    {
        abort_unless($job->client_id === $request->user()->id, 403);

        // Matching is only for finding someone; once a job is booked, completed or
        // cancelled there is nobody left to match.
        if ($job->status !== 'open') {
            return response()->json([
                'message' => 'Matches are only available for open jobs.',
            ], 409);
        }

        $sort = in_array($request->query('sort'), ['best', 'closest', 'top'], true) ? $request->query('sort') : 'best';

        $ranked = $this->matching->rank($job->title . '. ' . $job->description);

        if (empty($ranked)) {
            return response()->json([
                'job' => $job,
                'matches' => [],
                'sort' => $sort,
                'job_location_known' => $this->locations->find($job->location) !== null,
                'message' => 'The matching service is unavailable right now. Please try again shortly.',
            ]);
        }

        // Keep the saved category in step with the matcher, so open jobs posted
        // before a matcher fix get the corrected category too.
        if ($job->skill_category !== $ranked[0]['category']) {
            $job->skill_category = $ranked[0]['category'];
            $job->save();
        }

        $matches = collect($ranked)->take(3)->map(function ($item) use ($job, $sort) {
            $profiles = WorkerProfile::with('user:id,name')
                ->whereRaw('LOWER(skill_category) = ?', [strtolower($item['category'])])
                ->where('is_available', true)
                ->whereHas('user', fn ($q) => $q->whereNull('suspended_at'))
                ->orderByDesc('trust_score')
                ->get();

            return [
                'category' => $item['category'],
                'score' => $item['score'],
                'workers' => $this->ranker->rank($profiles, $job->location, $sort),
            ];
        })->values();

        return response()->json([
            'job' => $job,
            'matches' => $matches,
            'sort' => $sort,
            'job_location_known' => $this->locations->find($job->location) !== null,
            'message' => null,
        ]);
    }
}
