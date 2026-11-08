<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\User;
use App\Models\Vouch;
use App\Services\NotificationService;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;

class VouchController extends Controller
{
    public const WORKER_DAILY_LIMIT = 3;
    public const COMMUNITY_DAILY_LIMIT = 10;

    public function store(Request $request, User $user, TrustScoreService $trust)
    {
        $actor = $request->user();

        $check = self::eligibility($actor, $user);
        abort_unless($check['ok'], $check['status'], $check['message']);

        $data = $request->validate([
            'relationship_note' => ['nullable', 'string', 'max:500'],
        ]);

        Vouch::create([
            'voucher_id' => $actor->id,
            'vouched_user_id' => $user->id,
            'relationship_note' => $data['relationship_note'] ?? null,
        ]);

        $trust->recompute($user->id);

        $profile = $user->workerProfile()->first();

        NotificationService::send(
            $user->id,
            'vouch',
            "{$actor->name} vouched for you." . NotificationService::trustSentence($user->id),
            "/dashboard/workers/{$user->id}"
        );

        return response()->json([
            'worker_id' => $user->id,
            'trust_score' => (float) $profile->trust_score,
            'vouch_count' => (int) $profile->vouch_count,
        ], 201);
    }

    /**
     * Whether $actor may vouch for $target right now, and if not, why.
     * The vouch endpoint and the worker profile page both use this, so the
     * button on the page can never disagree with the rules.
     *
     * @return array{ok: bool, status: int, message: ?string, left: ?int}
     */
    public static function eligibility(User $actor, User $target): array
    {
        $isCommunityFigure = (bool) $actor->is_community_figure;
        $limit = $isCommunityFigure ? self::COMMUNITY_DAILY_LIMIT : self::WORKER_DAILY_LIMIT;

        $fail = fn (int $status, string $message) => [
            'ok' => false,
            'status' => $status,
            'message' => $message,
            'left' => null,
        ];

        if (! $isCommunityFigure && $actor->role !== 'worker') {
            return $fail(403, 'Only workers and verified community figures can vouch for workers.');
        }

        if ($actor->id === $target->id) {
            return $fail(422, 'You cannot vouch for yourself.');
        }

        if ($target->role !== 'worker' || ! $target->workerProfile()->exists()) {
            return $fail(422, 'That user is not a worker.');
        }

        if (! $isCommunityFigure) {
            $verified = Booking::where('worker_id', $actor->id)->where('status', 'completed')->exists();

            if (! $verified) {
                return $fail(403, 'Complete at least one job before you vouch for other workers.');
            }
        }

        if (Vouch::where('voucher_id', $actor->id)->where('vouched_user_id', $target->id)->exists()) {
            return $fail(422, 'You have already vouched for this worker.');
        }

        $recent = Vouch::where('voucher_id', $actor->id)->where('created_at', '>=', now()->subDay())->count();

        if ($recent >= $limit) {
            return $fail(429, "You can give at most {$limit} vouches per day.");
        }

        return ['ok' => true, 'status' => 200, 'message' => null, 'left' => $limit - $recent];
    }
}
