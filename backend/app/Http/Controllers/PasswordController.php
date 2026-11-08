<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PasswordController extends Controller
{
    /**
     * POST /api/profile/password/set
     *
     * For accounts created with Google, which have no password yet. Once a password
     * exists, the normal "change password" route (which asks for the current one) applies.
     */
    public function set(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->has_password) {
            return response()->json(['message' => 'You already have a password. Use "Change password" instead.'], 422);
        }

        $data = $request->validate([
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user->password = $data['password']; // hashed by the model cast
        $user->has_password = true;
        $user->save();

        return response()->json($user->fresh()->load('workerProfile'));
    }
}
