<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\Review;
use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use App\Services\NotificationService;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AdminController extends Controller
{
    private const WEEKS = 8;

    public function stats(Request $request)
    {
        $this->authorizeAdmin($request);

        $start = now()->startOfWeek()->subWeeks(self::WEEKS - 1);

        return response()->json([
            'users' => [
                'total' => User::count(),
                'workers' => User::where('role', 'worker')->count(),
                'clients' => User::where('role', 'client')->count(),
                'admins' => User::where('role', 'admin')->count(),
                'suspended' => User::whereNotNull('suspended_at')->count(),
                'community_figures' => User::where('is_community_figure', true)->count(),
            ],
            'jobs' => JobPosting::selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
            'bookings' => Booking::selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
            'vouches' => [
                'total' => Vouch::count(),
                'mutual_pairs' => $this->mutualPairs(),
            ],
            'reviews' => [
                'total' => Review::count(),
                'average' => round((float) Review::avg('rating'), 2),
            ],
            'average_trust' => round((float) WorkerProfile::avg('trust_score'), 3),
            'weekly' => [
                'labels' => collect(range(0, self::WEEKS - 1))
                    ->map(fn ($i) => $start->copy()->addWeeks($i)->format('j M'))
                    ->all(),
                'users' => $this->weeklyCounts(User::class, $start),
                'bookings' => $this->weeklyCounts(Booking::class, $start),
                'vouches' => $this->weeklyCounts(Vouch::class, $start),
            ],
        ]);
    }

    public function users(Request $request)
    {
        $this->authorizeAdmin($request);

        $query = User::with('workerProfile')->latest('id');

        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $query->where(fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%"));
        }

        if (in_array($request->query('role'), ['client', 'worker', 'admin'], true)) {
            $query->where('role', $request->query('role'));
        }

        if ($request->query('status') === 'suspended') {
            $query->whereNotNull('suspended_at');
        } elseif ($request->query('status') === 'active') {
            $query->whereNull('suspended_at');
        }

        return response()->json(
            $query->paginate(10)->through(fn ($user) => $this->presentUser($user))
        );
    }

    public function suspend(Request $request, User $user, TrustScoreService $trust)
    {
        $this->authorizeAdmin($request);

        abort_if($user->id === $request->user()->id, 422, 'You cannot suspend your own account.');
        abort_if($user->role === 'admin', 422, 'Administrator accounts cannot be suspended here.');

        $data = $request->validate([
            'suspended' => ['required', 'boolean'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        if ($data['suspended']) {
            $user->suspended_at = now();
            $user->suspension_reason = $data['reason'] ?? null;
            $user->save();

            $user->tokens()->delete();
            Booking::where('worker_id', $user->id)->where('status', 'pending')->update(['status' => 'cancelled']);
        } else {
            $user->suspended_at = null;
            $user->suspension_reason = null;
            $user->save();

            NotificationService::send($user->id, 'reinstated', 'Your account has been reinstated. Welcome back.', '/dashboard');
        }

        // A suspended person's vouches stop counting (and count again if they are reinstated).
        $trust->refreshAll();

        return response()->json($this->presentUser($user->fresh('workerProfile')));
    }

    public function communityFigure(Request $request, User $user, TrustScoreService $trust)
    {
        $this->authorizeAdmin($request);

        $data = $request->validate([
            'is_community_figure' => ['required', 'boolean'],
        ]);

        $user->is_community_figure = $data['is_community_figure'];
        $user->save();

        // Pre-trusted people anchor everyone's scores, so refresh them.
        $trust->refreshAll();

        if ($user->is_community_figure) {
            NotificationService::send(
                $user->id,
                'verified',
                'You are now a verified community figure. Your vouches carry extra weight.',
                '/dashboard/profile'
            );
        }

        return response()->json([
            'id' => $user->id,
            'is_community_figure' => $user->is_community_figure,
        ]);
    }

    public function vouches(Request $request)
    {
        $this->authorizeAdmin($request);

        $pairs = Vouch::get(['voucher_id', 'vouched_user_id'])
            ->mapWithKeys(fn ($v) => [$v->voucher_id . '-' . $v->vouched_user_id => true]);

        $recent = Vouch::with(['voucher:id,name,role,is_community_figure', 'vouched:id,name'])
            ->latest('id')
            ->limit(25)
            ->get();

        return response()->json($recent->map(fn ($v) => [
            'id' => $v->id,
            'voucher' => [
                'id' => $v->voucher_id,
                'name' => $v->voucher?->name,
                'kind' => $v->voucher?->is_community_figure ? 'community figure' : $v->voucher?->role,
            ],
            'vouched' => [
                'id' => $v->vouched_user_id,
                'name' => $v->vouched?->name,
            ],
            'note' => $v->relationship_note,
            'mutual' => $pairs->has($v->vouched_user_id . '-' . $v->voucher_id),
            'created_at' => $v->created_at,
        ])->values());
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()->role === 'admin', 403, 'Administrators only.');
    }

    private function presentUser(User $user): array
    {
        $profile = $user->workerProfile;

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role,
            'is_community_figure' => (bool) $user->is_community_figure,
            'suspended_at' => $user->suspended_at,
            'suspension_reason' => $user->suspension_reason,
            'created_at' => $user->created_at,
            'worker' => $profile ? [
                'skill_category' => $profile->skill_category,
                'trust_score' => (float) $profile->trust_score,
                'vouch_count' => (int) $profile->vouch_count,
                'is_available' => (bool) $profile->is_available,
            ] : null,
        ];
    }

    /** Number of pairs of people who have vouched for each other. */
    private function mutualPairs(): int
    {
        $pairs = Vouch::get(['voucher_id', 'vouched_user_id'])
            ->mapWithKeys(fn ($v) => [$v->voucher_id . '-' . $v->vouched_user_id => true]);

        $count = 0;
        foreach ($pairs->keys() as $key) {
            [$a, $b] = array_map('intval', explode('-', $key));
            if ($a < $b && $pairs->has($b . '-' . $a)) {
                $count++;
            }
        }

        return $count;
    }

    /** New rows per week for the last eight weeks, oldest first. */
    private function weeklyCounts(string $model, Carbon $start): array
    {
        $counts = array_fill(0, self::WEEKS, 0);

        foreach ($model::where('created_at', '>=', $start)->pluck('created_at') as $createdAt) {
            $weekStart = Carbon::parse($createdAt)->startOfWeek();
            $index = intdiv($weekStart->getTimestamp() - $start->getTimestamp(), 604800);
            $counts[max(0, min(self::WEEKS - 1, $index))]++;
        }

        return $counts;
    }
}