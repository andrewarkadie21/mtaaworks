<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\User;
use App\Models\Vouch;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;

class VouchController extends Controller
{
    private const WORKER_DAILY_LIMIT = 3;
    private const COMMUNITY_DAILY_LIMIT = 10;

    public function store(Request $request, User $user, TrustScoreService $trust)
    {
        $actor = $request->user();
        $isCommunityFigure = (bool) $actor->is_community_figure;

        abort_unless(
            $isCommunityFigure || $actor->role === 'worker',
            403,
            'Only workers and verified community figures can vouch for workers.'
        );
        abort_if($actor->id === $user->id, 422, 'You cannot vouch for yourself.');
        abort_unless($user->role === 'worker' && $user->workerProfile()->exists(), 422, 'That user is not a worker.');

        if (! $isCommunityFigure) {
            $verified = Booking::where('worker_id', $actor->id)->where('status', 'completed')->exists();
            abort_unless($verified, 403, 'Complete at least one job before you vouch for other workers.');
        }

        $already = Vouch::where('voucher_id', $actor->id)->where('vouched_user_id', $user->id)->exists();
        abort_if($already, 422, 'You have already vouched for this worker.');

        $limit = $isCommunityFigure ? self::COMMUNITY_DAILY_LIMIT : self::WORKER_DAILY_LIMIT;
        $recent = Vouch::where('voucher_id', $actor->id)->where('created_at', '>=', now()->subDay())->count();
        abort_if($recent >= $limit, 429, "You can give at most {$limit} vouches per day.");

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

        return response()->json([
            'worker_id' => $user->id,
            'trust_score' => (float) $profile->trust_score,
            'vouch_count' => (int) $profile->vouch_count,
        ], 201);
    }
}