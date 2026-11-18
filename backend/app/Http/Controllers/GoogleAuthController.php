<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\WorkerProfile;
use App\Support\SkillCategories;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class GoogleAuthController extends Controller
{
    /**
     * POST /api/auth/google
     *
     * Body: credential (Google ID token), and for a first-time sign-up also
     * role (client|worker) and, for workers, skill_category.
     *
     * - Known email  -> logs in (201 is never used here, 200 with token).
     * - Unknown email, no role -> 200 {status: needs_signup, name, email} (nothing is created).
     * - Unknown email, with role -> creates the account (201 with token).
     */
    public function handle(Request $request): JsonResponse
    {
        $data = $request->validate([
            'credential' => ['required', 'string'],
            'role' => ['nullable', 'in:client,worker'],
            'skill_category' => ['nullable', 'string', SkillCategories::rule()],
        ]);

        $claims = $this->verify($data['credential']);

        if ($claims === null) {
            return response()->json(['message' => 'Google sign-in could not be verified. Please try again.'], 422);
        }

        $email = strtolower($claims['email']);
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        if ($user) {
            if ($user->role === 'admin') {
                return response()->json(['message' => 'Administrator accounts must log in with email and password.'], 403);
            }

            if ($user->suspended_at !== null) {
                return response()->json(['message' => 'This account has been suspended. Please contact the MtaaWorks administrators.'], 403);
            }

            return $this->respond($user, 200);
        }

        if (empty($data['role'])) {
            return response()->json([
                'status' => 'needs_signup',
                'name' => $claims['name'] ?? Str::before($email, '@'),
                'email' => $email,
            ]);
        }

        if ($data['role'] === 'worker' && blank($data['skill_category'] ?? null)) {
            return response()->json([
                'message' => 'Tell us your skill so clients can find you.',
                'errors' => ['skill_category' => ['The skill field is required for workers.']],
            ], 422);
        }

        $user = DB::transaction(function () use ($data, $claims, $email) {
            $user = User::create([
                'name' => $claims['name'] ?? Str::before($email, '@'),
                'email' => $email,
                // Nobody knows this password; the person signs in with Google.
                'password' => Str::random(40),
                'role' => $data['role'],
                'preferred_language' => 'en',
            ]);

            $user->forceFill(['email_verified_at' => now(), 'has_password' => false])->save();

            if ($data['role'] === 'worker') {
                WorkerProfile::create([
                    'user_id' => $user->id,
                    'skill_category' => SkillCategories::normalize($data['skill_category']),
                ]);
            }

            return $user;
        });

        return $this->respond($user, 201);
    }

    private function respond(User $user, int $status): JsonResponse
    {
        return response()->json([
            'user' => $user->load('workerProfile'),
            'token' => $user->createToken('mtaaworks-token')->plainTextToken,
        ], $status);
    }

    /**
     * Ask Google to validate the ID token, then check it was issued for OUR app.
     *
     * @return array<string, mixed>|null the verified claims, or null when anything is wrong
     */
    private function verify(string $idToken): ?array
    {
        $clientId = config('google.client_id');

        if (blank($clientId)) {
            return null;
        }

        try {
            $response = Http::timeout(8)->get('https://oauth2.googleapis.com/tokeninfo', ['id_token' => $idToken]);
        } catch (\Throwable $e) {
            return null;
        }

        if (! $response->ok()) {
            return null;
        }

        $claims = $response->json();

        if (! is_array($claims)
            || ($claims['aud'] ?? null) !== $clientId
            || ! in_array($claims['iss'] ?? null, ['accounts.google.com', 'https://accounts.google.com'], true)
            || filter_var($claims['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN) !== true
            || empty($claims['email'])
            || (int) ($claims['exp'] ?? 0) < time()) {
            return null;
        }

        return $claims;
    }
}
