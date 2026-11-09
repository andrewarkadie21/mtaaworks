<?php

namespace App\Services;

use Illuminate\Support\Collection;

class WorkerRanker
{
    public function __construct(private LocationService $locations)
    {
    }

    /**
     * Rank the workers of one skill category for a job.
     *
     * $sort: best    = trust and closeness combined (default)
     *        closest = nearest first
     *        top     = highest trust first
     *
     * @param  Collection<int, \App\Models\WorkerProfile>  $profiles
     * @return Collection<int, array<string, mixed>>
     */
    public function rank(Collection $profiles, ?string $jobLocation, string $sort = 'best'): Collection
    {
        $cfg = config('ranking');
        $jobKnown = $this->locations->find($jobLocation) !== null;

        $rows = $profiles->map(function ($profile) use ($cfg, $jobLocation, $jobKnown) {
            $distance = $jobKnown ? $this->locations->distanceKm($jobLocation, $profile->location) : null;
            $trust = (float) $profile->trust_score;

            if (! $jobKnown) {
                $score = $trust; // no place to measure from: trust alone, as before
            } else {
                $proximity = $distance !== null ? exp(-$distance / $cfg['distance_scale_km']) : $cfg['unknown_proximity'];
                $score = $cfg['trust_weight'] * $trust + $cfg['proximity_weight'] * $proximity;
            }

            return [
                'worker_profile_id' => $profile->id,
                'worker_id' => $profile->user_id,
                'name' => $profile->user?->name,
                'trust_score' => $profile->trust_score,
                'vouch_count' => $profile->vouch_count,
                'location' => $profile->location,
                'bio' => $profile->bio,
                'distance_km' => $distance !== null ? round($distance, 1) : null,
                'match_score' => round($score, 3),
                '_trust' => $trust,
                '_distance' => $distance,
            ];
        });

        // Leave out workers beyond the radius, but only if someone closer exists.
        $withinRadius = $rows->filter(fn ($r) => $r['_distance'] !== null && $r['_distance'] <= $cfg['max_radius_km']);

        if ($withinRadius->isNotEmpty()) {
            $rows = $rows->reject(fn ($r) => $r['_distance'] !== null && $r['_distance'] > $cfg['max_radius_km']);
        }

        $far = PHP_FLOAT_MAX;

        $sorted = match ($sort) {
            'closest' => $rows->sort(fn ($a, $b) => [$a['_distance'] ?? $far, -$a['_trust']] <=> [$b['_distance'] ?? $far, -$b['_trust']]),
            'top' => $rows->sort(fn ($a, $b) => [-$a['_trust'], $a['_distance'] ?? $far] <=> [-$b['_trust'], $b['_distance'] ?? $far]),
            default => $rows->sort(fn ($a, $b) => [-$a['match_score'], -$a['_trust']] <=> [-$b['match_score'], -$b['_trust']]),
        };

        return $sorted
            ->take($cfg['per_category'])
            ->map(fn ($r) => collect($r)->except(['_trust', '_distance'])->all())
            ->values();
    }
}
