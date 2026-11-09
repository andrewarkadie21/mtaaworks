<?php

namespace App\Http\Controllers;

use App\Models\LoginCode;
use App\Services\TwoFactorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class TwoFactorController extends Controller
{
    /** POST /api/login/verify - the second step of logging in. */
    public function verify(Request $request, TwoFactorService $twoFactor): JsonResponse
    {
        $data = $request->validate([
            'challenge' => ['required', 'string'],
            'code' => ['required', 'digits:6'],
        ]);

        $row = LoginCode::with('user')->where('challenge', $data['challenge'])->first();

        if (! $row || $row->expires_at->isPast()) {
            $row?->delete();
            $this->fail('This code has expired. Please log in again.');
        }

        $max = (int) config('security.max_attempts');

        if (! hash_equals($row->code_hash, $twoFactor->hash($data['code']))) {
            $row->increment('attempts');
            $left = $max - $row->attempts;

            if ($left <= 0) {
                $row->delete();
                $this->fail('Too many wrong tries. Please log in again.');
            }

            $this->fail("That code is not right. {$left} ".($left === 1 ? 'try' : 'tries').' left.');
        }

        $user = $row->user;
        $row->delete();

        if ($user->suspended_at) {
            $this->fail('This account has been suspended. Please contact the MtaaWorks administrators.');
        }

        return response()->json([
            'user' => $user->load('workerProfile'),
            'token' => $user->createToken('mtaaworks-token')->plainTextToken,
        ]);
    }

    /** POST /api/login/resend */
    public function resend(Request $request, TwoFactorService $twoFactor): JsonResponse
    {
        $data = $request->validate(['challenge' => ['required', 'string']]);

        $row = LoginCode::with('user')->where('challenge', $data['challenge'])->first();

        if (! $row) {
            $this->fail('This login has expired. Please log in again.');
        }

        $wait = config('security.resend_seconds');

        if ($row->last_sent_at->gt(now()->subSeconds($wait))) {
            return response()->json(['message' => 'Please wait a moment before asking for another code.'], 429);
        }

        try {
            $twoFactor->issue($row, $row->user);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['message' => 'We could not send the code right now. Please try again shortly.'], 503);
        }

        return response()->json(['status' => 'sent', 'expires_in' => config('security.code_ttl_minutes') * 60]);
    }

    /** POST /api/profile/two-factor - turn the emailed code on or off for yourself. */
    public function toggle(Request $request): JsonResponse
    {
        $data = $request->validate([
            'enabled' => ['required', 'boolean'],
            'password' => ['nullable', 'string'],
        ]);

        $user = $request->user();

        if ($user->role === 'admin' && config('security.require_admin_two_factor')) {
            return response()->json(['message' => 'The emailed code is always required for administrators.'], 422);
        }

        if (! $user->has_password) {
            return response()->json(['message' => 'Set a password first. The emailed code protects logging in with email and password.'], 422);
        }

        if (! Hash::check($data['password'] ?? '', $user->password)) {
            throw ValidationException::withMessages(['password' => ['The password is incorrect.']]);
        }

        $user->forceFill(['two_factor_enabled' => $data['enabled']])->save();

        return response()->json($user->fresh()->load('workerProfile'));
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['code' => [$message]]);
    }
}
