<?php

namespace App\Services;

use App\Models\Review;
use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use Illuminate\Support\Facades\DB;

class TrustScoreService
{
    // Fallback formula, used only when the trust engine cannot be reached.
    private const PRIOR_RATING = 3.0;
    private const PRIOR_WEIGHT = 3;
    private const VOUCH_HALF_POINT = 3.0;
    private const RATING_SHARE = 0.6;
    private const VOUCH_SHARE = 0.4;

    // Pre-trust weights sent to the engine: community figures anchor the graph,
    // clients count for a quarter as much.
    private const COMMUNITY_FIGURE_WEIGHT = 1.0;
    private const CLIENT_WEIGHT = 0.25;

    public function __construct(private TrustEngineClient $engine)
    {
    }

    /**
     * Refresh trust scores after a rating or vouch and return this worker's new score.
     * The engine scores the whole vouch graph, so every worker's score is updated.
     */
    public function recompute(int $userId): ?float
    {
        $profile = WorkerProfile::where('user_id', $userId)->first();

        if (! $profile) {
            return null;
        }

        if ($this->refreshAll()) {
            return (float) $profile->fresh()->trust_score;
        }

        return $this->fallback($profile);
    }

    /**
     * Score every worker with the trust engine. Returns false if the engine is unavailable.
     */
    public function refreshAll(): bool
    {
        $workerIds = WorkerProfile::pluck('user_id')->all();

        if (empty($workerIds)) {
            return true;
        }

        $ratings = Review::whereIn('reviewed_user_id', $workerIds)
            ->get(['reviewed_user_id', 'rating'])
            ->groupBy('reviewed_user_id');

        $workers = array_map(fn ($id) => [
            'id' => $id,
            'ratings' => ($ratings[$id] ?? collect())->pluck('rating')->map(fn ($r) => (int) $r)->values()->all(),
        ], $workerIds);

        // Vouches from suspended people do not count.
        $suspended = User::whereNotNull('suspended_at')->pluck('id');
        $allVouches = Vouch::whereNotIn('voucher_id', $suspended)->get(['voucher_id', 'vouched_user_id', 'weight']);

        $vouches = $allVouches->map(fn ($v) => [
            'voucher_id' => $v->voucher_id,
            'vouched_id' => $v->vouched_user_id,
            'weight' => (float) $v->weight,
        ])->values()->all();

        $pretrust = $this->pretrust($allVouches->pluck('voucher_id')->unique()->all());

        $scores = $this->engine->score($workers, $vouches, $pretrust);

        if ($scores === null) {
            return false;
        }

        $counts = $allVouches->groupBy('vouched_user_id')->map->count();

        DB::transaction(function () use ($workerIds, $scores, $counts) {
            foreach ($workerIds as $id) {
                if (! isset($scores[$id])) {
                    continue;
                }

                WorkerProfile::where('user_id', $id)->update([
                    'trust_score' => round((float) $scores[$id]['score'], 4),
                    'vouch_count' => (int) ($counts[$id] ?? 0),
                ]);
            }
        });

        return true;
    }

    public function calculate(float $ratingSum, int $ratingCount, float $vouchWeight): float
    {
        $average = ($ratingSum + self::PRIOR_RATING * self::PRIOR_WEIGHT)
            / ($ratingCount + self::PRIOR_WEIGHT);

        $ratingPart = ($average - 1) / 4;
        $vouchPart = 0.5 + 0.5 * ($vouchWeight / ($vouchWeight + self::VOUCH_HALF_POINT));

        return round(self::RATING_SHARE * $ratingPart + self::VOUCH_SHARE * $vouchPart, 4);
    }

    private function pretrust(array $voucherIds): array
    {
        if (empty($voucherIds)) {
            return [];
        }

        $weights = [];

        foreach (User::whereIn('id', $voucherIds)->get(['id', 'role', 'is_community_figure']) as $user) {
            if ($user->is_community_figure) {
                $weights[$user->id] = self::COMMUNITY_FIGURE_WEIGHT;
            } elseif ($user->role === 'client') {
                $weights[$user->id] = self::CLIENT_WEIGHT;
            }
        }

        return $weights;
    }

    private function fallback(WorkerProfile $profile): float
    {
        $reviews = Review::where('reviewed_user_id', $profile->user_id);
        $vouches = Vouch::where('vouched_user_id', $profile->user_id);

        $score = $this->calculate(
            (float) $reviews->sum('rating'),
            $reviews->count(),
            (float) $vouches->sum('weight'),
        );

        $profile->trust_score = $score;
        $profile->vouch_count = $vouches->count();
        $profile->save();

        return $score;
    }
}