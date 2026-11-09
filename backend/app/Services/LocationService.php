<?php

namespace App\Services;

class LocationService
{
    /** @return array<int, string> */
    public function names(): array
    {
        return array_keys(config('areas.list'));
    }

    /**
     * Find the known area for a piece of text ("kasarani", "South B Estate"...).
     *
     * @return array{name: string, lat: float, lng: float}|null
     */
    public function find(?string $text): ?array
    {
        $needle = $this->normalise($text);

        if ($needle === '') {
            return null;
        }

        $best = null;

        foreach (config('areas.list') as $name => [$lat, $lng]) {
            $key = $this->normalise($name);

            if ($key === $needle) {
                return ['name' => $name, 'lat' => $lat, 'lng' => $lng];
            }

            // "South B Estate" contains "South B": keep the longest area name that fits.
            if (str_contains($needle, $key) && ($best === null || strlen($key) > strlen($best['key']))) {
                $best = ['key' => $key, 'name' => $name, 'lat' => $lat, 'lng' => $lng];
            }
        }

        return $best ? ['name' => $best['name'], 'lat' => $best['lat'], 'lng' => $best['lng']] : null;
    }

    /** Straight-line (Haversine) distance in km, or null if either place is unknown. */
    public function distanceKm(?string $from, ?string $to): ?float
    {
        $a = $this->find($from);
        $b = $this->find($to);

        if (! $a || ! $b) {
            return null;
        }

        $earth = 6371.0;
        $dLat = deg2rad($b['lat'] - $a['lat']);
        $dLng = deg2rad($b['lng'] - $a['lng']);

        $h = sin($dLat / 2) ** 2
            + cos(deg2rad($a['lat'])) * cos(deg2rad($b['lat'])) * sin($dLng / 2) ** 2;

        return 2 * $earth * asin(min(1, sqrt($h)));
    }

    private function normalise(?string $text): string
    {
        return preg_replace('/[^a-z0-9]/', '', strtolower((string) $text));
    }
}
