<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Throwable;

class MatchingService
{
    /**
     * Ask the ML service to rank the skill categories for a job description.
     * Returns [] if the service is unreachable, so job posting never breaks.
     *
     * @return array<int, array{category: string, score: float}>
     */
    public function rank(string $text): array
    {
        $url = rtrim(config('services.ml.url', 'http://127.0.0.1:8001'), '/');

        try {
            $response = Http::timeout(30)->acceptJson()->post($url . '/match', ['text' => $text]);

            if (! $response->successful()) {
                return [];
            }

            return $response->json('matches', []) ?? [];
        } catch (Throwable $e) {
            report($e);

            return [];
        }
    }
}
