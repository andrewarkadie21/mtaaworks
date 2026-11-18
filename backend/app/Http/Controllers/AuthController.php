<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\WorkerProfile;
use App\Services\TwoFactorService;
use App\Support\SkillCategories;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in(['client', 'worker'])],
            'phone' => ['nullable', 'string', 'max:20'],
            'preferred_language' => ['nullable', Rule::in(['en', 'sw', 'sheng'])],
            'skill_category' => ['required_if:role,worker', 'nullable', 'string', SkillCategories::rule()],
        ]);

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'role' => $data['role'],
                'phone' => $data['phone'] ?? null,
                'preferred_language' => $data['preferred_language'] ?? 'en',
            ]);

            if ($data['role'] === 'worker') {
                WorkerProfile::create([
                    'user_id' => $user->id,
                    'skill_category' => SkillCategories::normalize($data['skill_category']),
                ]);
            }

            return $user;
        });

        $token = $user->createToken('mtaaworks-token')->plainTextToken;

        return response()->json([
            'user' => $user->load('workerProfile'),
            'token' => $token,
        ], 201);
    }

    public function login(Request $request, TwoFactorService $twoFactor)
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if ($user->suspended_at) {
            throw ValidationException::withMessages([
                'email' => ['This account has been suspended. Please contact the MtaaWorks administrators.'],
            ]);
        }

        // Second step: email a 6-digit code instead of handing out a token yet.
        if ($twoFactor->required($user)) {
            try {
                $row = $twoFactor->start($user);
            } catch (\Throwable $e) {
                report($e);

                return response()->json([
                    'message' => 'We could not send your login code right now. Please try again in a moment.',
                ], 503);
            }

            return response()->json([
                'status' => 'two_factor_required',
                'challenge' => $row->challenge,
                'email' => TwoFactorService::mask($user->email),
                'expires_in' => config('security.code_ttl_minutes') * 60,
            ]);
        }

        $token = $user->createToken('mtaaworks-token')->plainTextToken;

        return response()->json([
            'user' => $user->load('workerProfile'),
            'token' => $token,
        ]);
    }

    public function me(Request $request)
    {
        return response()->json($request->user()->load('workerProfile'));
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out']);
    }
}
