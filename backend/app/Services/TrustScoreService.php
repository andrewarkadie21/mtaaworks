<?php

namespace App\Services;

use App\Models\Review;
use App\Models\Vouch;
use App\Models\WorkerProfile;

class TrustScoreService
{
    private const PRIOR_RATING = 3.0;
    private const PRIOR_WEIGHT = 3;
    private const VOUCH_HALF_POINT = 3.0;
    private const RATING_SHARE = 0.6;
    private const VOUCH_SHARE = 0.4;

    /**
     * Recompute and store a worker's trust score and vouch count
     * from the reviews and vouches tables.
     */
    public function recompute(int $userId): ?float
    {
        $profile = WorkerProfile::where('user_id', $userId)->first();

        if (! $profile) {
            return null;
        }

        $reviews = Review::where('reviewed_user_id', $userId);
        $vouches = Vouch::where('vouched_user_id', $userId);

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

    public function calculate(float $ratingSum, int $ratingCount, float $vouchWeight): float
    {
        $average = ($ratingSum + self::PRIOR_RATING * self::PRIOR_WEIGHT)
            / ($ratingCount + self::PRIOR_WEIGHT);

        $ratingPart = ($average - 1) / 4;
        $vouchPart = 0.5 + 0.5 * ($vouchWeight / ($vouchWeight + self::VOUCH_HALF_POINT));

        return round(self::RATING_SHARE * $ratingPart + self::VOUCH_SHARE * $vouchPart, 4);
    }
}