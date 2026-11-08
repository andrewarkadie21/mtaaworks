<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\Review;
use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AdminAnalyticsController extends Controller
{
    /** How many buckets the chart shows for each period. */
    private const BUCKETS = ['day' => 14, 'week' => 8, 'month' => 12];

    /** Numbers for the admin dashboard: cards, chart series and recent activity. */
    public function dashboard(Request $request)
    {
        $this->authorizeAdmin($request);

        $period = $request->validate([
            'period' => ['nullable', 'in:day,week,month'],
        ])['period'] ?? 'week';

        $starts = $this->bucketStarts($period);
        $current = $starts[count($starts) - 1];
        $previous = $starts[count($starts) - 2];
        $next = $this->nextStart($period, $current);

        $totalPeople = User::count();
        $peopleBefore = User::where('created_at', '<', $current)->count();

        return response()->json([
            'period' => $period,
            'cards' => [
                'new_people' => $this->card(
                    $this->between(User::class, 'created_at', $current, $next),
                    $this->between(User::class, 'created_at', $previous, $current),
                ),
                'total_people' => [
                    'value' => $totalPeople,
                    'previous' => $peopleBefore,
                    'change' => $this->change($totalPeople, $peopleBefore),
                ],
                'jobs_posted' => $this->card(
                    $this->between(JobPosting::class, 'created_at', $current, $next),
                    $this->between(JobPosting::class, 'created_at', $previous, $current),
                ),
                'bookings_completed' => $this->card(
                    $this->between(Booking::where('status', 'completed'), 'completed_at', $current, $next),
                    $this->between(Booking::where('status', 'completed'), 'completed_at', $previous, $current),
                ),
            ],
            'series' => [
                'labels' => array_map(fn ($start) => $this->label($period, $start), $starts),
                'people' => $this->bucketCounts(User::class, $period, $starts),
                'jobs' => $this->bucketCounts(JobPosting::class, $period, $starts),
                'bookings' => $this->bucketCounts(Booking::class, $period, $starts),
                'vouches' => $this->bucketCounts(Vouch::class, $period, $starts),
            ],
            'recent' => $this->recentActivity(),
        ]);
    }

    /** Numbers for the analytics page: funnel, rates, demand and supply, languages, trust, ratings. */
    public function insights(Request $request)
    {
        $this->authorizeAdmin($request);

        $bookings = Booking::get(['id', 'status', 'created_at', 'completed_at']);
        $accepted = $bookings->whereIn('status', ['confirmed', 'completed'])->count();
        $answered = $bookings->where('status', '!=', 'pending')->count();
        $completed = $bookings->where('status', 'completed');
        $timed = $completed->filter(fn ($b) => $b->completed_at !== null);

        $averageHours = $timed->isEmpty()
            ? null
            : round($timed->avg(fn ($b) => abs($b->created_at->diffInMinutes($b->completed_at)) / 60), 1);

        $scores = WorkerProfile::whereHas('user', fn ($q) => $q->whereNull('suspended_at'))->pluck('trust_score');
        $trustBuckets = array_fill(0, 5, 0);
        foreach ($scores as $score) {
            $trustBuckets[min(4, (int) floor(((float) $score) * 5))]++;
        }

        $stars = Review::selectRaw('rating, count(*) as total')->groupBy('rating')->pluck('total', 'rating');

        return response()->json([
            'funnel' => [
                ['key' => 'posted', 'label' => 'Jobs posted', 'count' => JobPosting::count()],
                ['key' => 'requested', 'label' => 'A worker was requested', 'count' => JobPosting::whereHas('bookings')->count()],
                ['key' => 'accepted', 'label' => 'A worker accepted', 'count' => JobPosting::whereHas('bookings', fn ($q) => $q->whereIn('status', ['confirmed', 'completed']))->count()],
                ['key' => 'completed', 'label' => 'The job was completed', 'count' => JobPosting::whereHas('bookings', fn ($q) => $q->where('status', 'completed'))->count()],
            ],
            'rates' => [
                'acceptance' => $answered > 0 ? round($accepted / $answered * 100, 1) : null,
                'completion' => $accepted > 0 ? round($completed->count() / $accepted * 100, 1) : null,
                'average_hours_to_complete' => $averageHours,
                'cancelled' => $bookings->where('status', 'cancelled')->count(),
            ],
            'categories' => $this->demandAndSupply(),
            'languages' => [
                'jobs' => JobPosting::selectRaw('language, count(*) as total')->groupBy('language')->pluck('total', 'language'),
                'people' => User::where('role', '!=', 'admin')
                    ->selectRaw('preferred_language, count(*) as total')
                    ->groupBy('preferred_language')
                    ->pluck('total', 'preferred_language'),
            ],
            'trust' => [
                'labels' => ['0.0 to 0.2', '0.2 to 0.4', '0.4 to 0.6', '0.6 to 0.8', '0.8 to 1.0'],
                'buckets' => $trustBuckets,
                'average' => round((float) ($scores->avg() ?? 0), 3),
                'top' => WorkerProfile::with('user:id,name')
                    ->whereHas('user', fn ($q) => $q->whereNull('suspended_at'))
                    ->orderByDesc('trust_score')
                    ->orderByDesc('vouch_count')
                    ->limit(5)
                    ->get()
                    ->map(fn ($profile) => [
                        'name' => $profile->user?->name,
                        'skill_category' => $profile->skill_category,
                        'trust_score' => (float) $profile->trust_score,
                        'vouch_count' => (int) $profile->vouch_count,
                    ])
                    ->values(),
            ],
            'ratings' => [
                'distribution' => array_map(fn ($star) => (int) ($stars[$star] ?? 0), [1, 2, 3, 4, 5]),
                'total' => Review::count(),
                'average' => round((float) Review::avg('rating'), 2),
            ],
        ]);
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()->role === 'admin', 403, 'Administrators only.');
    }

    /** Jobs and workers per skill, so gaps between demand and supply stand out. */
    private function demandAndSupply(): array
    {
        $jobs = JobPosting::selectRaw('LOWER(skill_category) as category, count(*) as total')
            ->groupBy('category')
            ->pluck('total', 'category');

        $workers = WorkerProfile::selectRaw('LOWER(skill_category) as category, count(*) as total')
            ->groupBy('category')
            ->pluck('total', 'category');

        return $jobs->keys()->merge($workers->keys())->unique()->map(fn ($key) => [
            'category' => $key === '' ? 'Unclassified' : ucfirst((string) $key),
            'jobs' => (int) ($jobs[$key] ?? 0),
            'workers' => (int) ($workers[$key] ?? 0),
        ])->sortByDesc(fn ($row) => $row['jobs'] * 1000 + $row['workers'])->take(8)->values()->all();
    }

    /** The latest things people did, newest first. */
    private function recentActivity(): array
    {
        $events = collect();

        foreach (User::latest('id')->limit(6)->get(['id', 'name', 'role', 'created_at']) as $user) {
            $events->push([
                'name' => $user->name,
                'detail' => "joined as a {$user->role}",
                'tag' => ucfirst($user->role),
                'at' => $user->created_at,
            ]);
        }

        foreach (JobPosting::with('client:id,name')->latest('id')->limit(6)->get() as $job) {
            $events->push([
                'name' => $job->client?->name ?? 'A client',
                'detail' => "posted \"{$job->title}\"",
                'tag' => 'Job',
                'at' => $job->created_at,
            ]);
        }

        $done = Booking::with(['worker:id,name', 'job:id,title'])->where('status', 'completed')->latest('id')->limit(6)->get();
        foreach ($done as $booking) {
            $events->push([
                'name' => $booking->worker?->name ?? 'A worker',
                'detail' => "completed \"{$booking->job?->title}\"",
                'tag' => 'Completed',
                'at' => $booking->completed_at ?? $booking->updated_at,
            ]);
        }

        foreach (Vouch::with(['voucher:id,name', 'vouched:id,name'])->latest('id')->limit(6)->get() as $vouch) {
            $events->push([
                'name' => $vouch->voucher?->name ?? 'Someone',
                'detail' => 'vouched for ' . ($vouch->vouched?->name ?? 'a worker'),
                'tag' => 'Vouch',
                'at' => $vouch->created_at,
            ]);
        }

        foreach (Review::with(['reviewer:id,name', 'reviewed:id,name'])->latest('id')->limit(6)->get() as $review) {
            $events->push([
                'name' => $review->reviewer?->name ?? 'A client',
                'detail' => 'rated ' . ($review->reviewed?->name ?? 'a worker'),
                'tag' => $review->rating . ' stars',
                'at' => $review->created_at,
            ]);
        }

        return $events
            ->sortByDesc(fn ($event) => $event['at']?->getTimestamp() ?? 0)
            ->take(8)
            ->values()
            ->all();
    }

    private function card(int $value, int $previous): array
    {
        return ['value' => $value, 'previous' => $previous, 'change' => $this->change($value, $previous)];
    }

    /** Percentage change, or null when there is nothing earlier to compare with. */
    private function change(int $value, int $previous): ?float
    {
        return $previous > 0 ? round(($value - $previous) / $previous * 100, 1) : null;
    }

    private function between($query, string $column, Carbon $from, Carbon $to): int
    {
        $builder = is_string($query) ? $query::query() : $query;

        return $builder->where($column, '>=', $from)->where($column, '<', $to)->count();
    }

    /** Start of every chart bucket for the period, oldest first. */
    private function bucketStarts(string $period): array
    {
        $count = self::BUCKETS[$period];

        $first = match ($period) {
            'day' => now()->startOfDay()->subDays($count - 1),
            'week' => now()->startOfWeek()->subWeeks($count - 1),
            'month' => now()->startOfMonth()->subMonths($count - 1),
        };

        return array_map(fn ($i) => match ($period) {
            'day' => $first->copy()->addDays($i),
            'week' => $first->copy()->addWeeks($i),
            'month' => $first->copy()->addMonths($i),
        }, range(0, $count - 1));
    }

    private function nextStart(string $period, Carbon $start): Carbon
    {
        return match ($period) {
            'day' => $start->copy()->addDay(),
            'week' => $start->copy()->addWeek(),
            'month' => $start->copy()->addMonth(),
        };
    }

    private function label(string $period, Carbon $start): string
    {
        return $period === 'month' ? $start->format('M') : $start->format('j M');
    }

    /** New rows in each chart bucket. */
    private function bucketCounts(string $model, string $period, array $starts): array
    {
        $count = count($starts);
        $counts = array_fill(0, $count, 0);

        foreach ($model::where('created_at', '>=', $starts[0])->pluck('created_at') as $createdAt) {
            $moment = Carbon::parse($createdAt);

            $index = match ($period) {
                'day' => intdiv($moment->copy()->startOfDay()->getTimestamp() - $starts[0]->getTimestamp(), 86400),
                'week' => intdiv($moment->copy()->startOfWeek()->getTimestamp() - $starts[0]->getTimestamp(), 604800),
                'month' => ($moment->year - $starts[0]->year) * 12 + ($moment->month - $starts[0]->month),
            };

            $counts[max(0, min($count - 1, $index))]++;
        }

        return $counts;
    }
}
