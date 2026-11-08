<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Review;
use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use Illuminate\Http\Request;

class WorkerController extends Controller
{
    private const PAGE_SIZE = 12;

    /** The ten best-vouched available workers, shown on the client's home page. */
    public function top()
    {
        $workers = WorkerProfile::with('user:id,name')
            ->where('is_available', true)
            ->whereHas('user', fn ($q) => $q->whereNull('suspended_at'))
            ->orderByDesc('vouch_count')
            ->orderByDesc('trust_score')
            ->limit(10)
            ->get()
            ->map(fn ($profile) => [
                'worker_profile_id' => $profile->id,
                'worker_id' => $profile->user_id,
                'name' => $profile->user?->name,
                'skill_category' => $profile->skill_category,
                'trust_score' => $profile->trust_score,
                'vouch_count' => $profile->vouch_count,
                'location' => $profile->location,
                'bio' => $profile->bio,
            ])
            ->values();

        return response()->json($workers);
    }

    /** Browse and search every active worker. */
    public function index(Request $request)
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'skill' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'in:trust,vouches,newest'],
            'available' => ['nullable', 'boolean'],
        ]);

        $active = fn ($q) => $q->whereNull('suspended_at');

        $query = WorkerProfile::with('user:id,name')->whereHas('user', $active);

        $term = trim((string) ($filters['q'] ?? ''));
        if ($term !== '') {
            $like = "%{$term}%";
            $query->where(fn ($q) => $q
                ->where('skill_category', 'like', $like)
                ->orWhere('location', 'like', $like)
                ->orWhere('bio', 'like', $like)
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', $like)));
        }

        if (! empty($filters['skill'])) {
            $query->whereRaw('LOWER(skill_category) = ?', [strtolower($filters['skill'])]);
        }

        if ($request->boolean('available')) {
            $query->where('is_available', true);
        }

        match ($filters['sort'] ?? 'trust') {
            'vouches' => $query->orderByDesc('vouch_count')->orderByDesc('trust_score'),
            'newest' => $query->orderByDesc('id'),
            default => $query->orderByDesc('trust_score')->orderByDesc('vouch_count'),
        };

        $page = $query->paginate(self::PAGE_SIZE);

        $skills = WorkerProfile::whereHas('user', $active)
            ->pluck('skill_category')
            ->map(fn ($skill) => strtolower((string) $skill))
            ->unique()
            ->sort()
            ->values();

        return response()->json([
            'data' => $page->getCollection()->map(fn ($profile) => $this->card($profile))->values(),
            'total' => $page->total(),
            'current_page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'skills' => $skills,
        ]);
    }

    /** One worker's public profile, with what the viewer can do about it. */
    public function show(Request $request, User $user)
    {
        $profile = $user->workerProfile;

        abort_if($user->role !== 'worker' || ! $profile || $user->suspended_at, 404, 'Worker not found.');

        $reviewQuery = Review::where('reviewed_user_id', $user->id);

        $reviews = Review::with('reviewer:id,name')
            ->where('reviewed_user_id', $user->id)
            ->latest('id')
            ->limit(5)
            ->get()
            ->map(fn ($review) => [
                'id' => $review->id,
                'rating' => (int) $review->rating,
                'comment' => $review->comment,
                'reviewer' => $this->shortName($review->reviewer?->name),
                'created_at' => $review->created_at,
            ])
            ->values();

        // Vouches from suspended people do not count, so they are not shown either.
        $vouchers = Vouch::with('voucher:id,name,role,is_community_figure')
            ->where('vouched_user_id', $user->id)
            ->whereHas('voucher', fn ($q) => $q->whereNull('suspended_at'))
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(fn ($vouch) => [
                'id' => $vouch->id,
                'name' => $this->shortName($vouch->voucher?->name),
                'kind' => $vouch->voucher?->is_community_figure ? 'community figure' : $vouch->voucher?->role,
                'note' => $vouch->relationship_note,
                'created_at' => $vouch->created_at,
            ])
            ->values();

        return response()->json([
            'worker' => $this->card($profile) + [
                'bio' => $profile->bio,
                'member_since' => $user->created_at,
            ],
            'stats' => [
                'completed_jobs' => Booking::where('worker_id', $user->id)->where('status', 'completed')->count(),
                'review_count' => (clone $reviewQuery)->count(),
                'average_rating' => round((float) (clone $reviewQuery)->avg('rating'), 1),
            ],
            'reviews' => $reviews,
            'vouchers' => $vouchers,
            'viewer' => $this->viewerState($request->user(), $user),
        ]);
    }

    private function card(WorkerProfile $profile): array
    {
        return [
            'worker_id' => $profile->user_id,
            'worker_profile_id' => $profile->id,
            'name' => $profile->user?->name,
            'skill_category' => $profile->skill_category,
            'location' => $profile->location,
            'trust_score' => (float) $profile->trust_score,
            'vouch_count' => (int) $profile->vouch_count,
            'is_available' => (bool) $profile->is_available,
        ];
    }

    /** "Wanjiru Kamau" becomes "Wanjiru K." so profiles do not expose full names of reviewers. */
    private function shortName(?string $name): string
    {
        $parts = preg_split('/\s+/', trim((string) $name), -1, PREG_SPLIT_NO_EMPTY);

        if (! $parts) {
            return 'Someone';
        }

        return count($parts) > 1 ? $parts[0] . ' ' . mb_substr(end($parts), 0, 1) . '.' : $parts[0];
    }

    /** What the person looking at this profile may do, and the reason when they may not. */
    private function viewerState(User $actor, User $target): array
    {
        $state = [
            'is_self' => $actor->id === $target->id,
            'has_vouched' => false,
            'can_vouch' => false,
            'vouches_left' => null,
            'reason' => null,
            'via_bookings' => false,
            'role' => $actor->role,
        ];

        if ($state['is_self']) {
            return $state;
        }

        if ($actor->role === 'admin') {
            $state['reason'] = 'Administrators do not vouch.';

            return $state;
        }

        if (Vouch::where('voucher_id', $actor->id)->where('vouched_user_id', $target->id)->exists()) {
            $state['has_vouched'] = true;

            return $state;
        }

        if ($actor->role === 'client' && ! $actor->is_community_figure) {
            $worked = Booking::where('worker_id', $target->id)
                ->where('status', 'completed')
                ->whereHas('job', fn ($q) => $q->where('client_id', $actor->id))
                ->exists();

            $state['via_bookings'] = $worked;
            $state['reason'] = $worked
                ? 'You can rate and vouch for this worker from your Bookings page.'
                : 'You can vouch for a worker after they finish a job for you.';

            return $state;
        }

        $check = VouchController::eligibility($actor, $target);
        $state['can_vouch'] = $check['ok'];
        $state['vouches_left'] = $check['left'];
        $state['reason'] = $check['ok'] ? null : $check['message'];

        return $state;
    }
}
