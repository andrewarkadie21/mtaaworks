<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ends a login token that has been idle for too long (for example someone who closed the tab).
 * The page's background notification check does not count as activity.
 */
class EnforceIdleTimeout
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user('sanctum');
        $token = $user?->currentAccessToken();

        if (! $token instanceof PersonalAccessToken) {
            return $next($request);
        }

        $minutes = config('security.idle_minutes.'.($user->role === 'admin' ? 'admin' : 'default'), 30);
        $key = 'token-seen:'.$token->id;
        $seen = Cache::get($key) ?? $token->created_at?->timestamp ?? now()->timestamp;

        if (now()->timestamp - $seen > $minutes * 60) {
            $token->delete();
            Cache::forget($key);

            return response()->json(['message' => 'Your session timed out because you were inactive. Please log in again.'], 401);
        }

        $isBackgroundCheck = $request->isMethod('GET') && $request->is('api/notifications');

        if (! $isBackgroundCheck) {
            Cache::put($key, now()->timestamp, now()->addDays(2));
        }

        return $next($request);
    }
}
