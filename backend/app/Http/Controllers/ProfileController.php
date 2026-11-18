<?php

namespace App\Http\Controllers;

use App\Support\SkillCategories;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class ProfileController extends Controller
{
    public function update(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes', 'required', 'email', 'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'preferred_language' => ['sometimes', Rule::in(['en', 'sw', 'sheng'])],
            'skill_category' => ['sometimes', 'required', 'string', SkillCategories::rule()],
            'location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'bio' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'is_available' => ['sometimes', 'boolean'],
        ]);

        foreach (['name', 'email', 'phone', 'preferred_language'] as $field) {
            if (array_key_exists($field, $data)) {
                $user->{$field} = $data[$field];
            }
        }
        $user->save();

        if (array_key_exists('skill_category', $data)) {
            $data['skill_category'] = SkillCategories::normalize($data['skill_category']);
        }

        if ($user->role === 'worker' && $user->workerProfile) {
            $profile = $user->workerProfile;

            foreach (['skill_category', 'location', 'bio', 'is_available'] as $field) {
                if (array_key_exists($field, $data)) {
                    $profile->{$field} = $data[$field];
                }
            }
            $profile->save();
        }

        return response()->json($user->fresh()->load('workerProfile'));
    }

    public function password(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Your current password is incorrect.'],
            ]);
        }

        $user->password = $data['password'];
        $user->save();

        // Sign out every other device, keep this one.
        $current = $user->currentAccessToken();
        if ($current instanceof PersonalAccessToken) {
            $user->tokens()->where('id', '!=', $current->id)->delete();
        }

        return response()->json(['message' => 'Password updated']);
    }
}