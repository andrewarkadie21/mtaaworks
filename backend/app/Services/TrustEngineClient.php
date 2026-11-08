<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Throwable;

class TrustEngineClient
{
    /**
     * Ask the ML service to score every worker. Returns null if the engine is switched
     * off or unreachable, so ratings and vouches never fail because of it.
     *
     * @return array<int, array<string, mixed>>|null scores keyed by worker id
     */
    public function score(array $workers, array $vouches, array $pretrust): ?array
    {
        if (! config('services.ml.trust_enabled', true)) {
            return null;
        }

        $url = rtrim(config('services.ml.url', 'http://127.0.0.1:8001'), '/');

        try {
            $response = Http::timeout(15)->acceptJson()->post($url . '/trust-score', [
                'workers' => $workers,
                'vouches' => $vouches,
                // An empty PHP array would be sent as [] but the engine expects an object.
                'pretrust' => (object) $pretrust,
            ]);

            if (! $response->successful()) {
                return null;
            }

            $scores = $response->json('scores');

            return is_array($scores) ? collect($scores)->keyBy('worker_id')->all() : null;
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }
}