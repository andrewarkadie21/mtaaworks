<?php

namespace App\Http\Controllers;

use App\Models\WorkerProfile;

class WorkerController extends Controller
{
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
}