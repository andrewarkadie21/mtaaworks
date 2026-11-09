<?php

namespace App\Services;

use App\Mail\LoginCodeMail;
use App\Models\LoginCode;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class TwoFactorService
{
    public function required(User $user): bool
    {
        if ($user->role === 'admin' && config('security.require_admin_two_factor')) {
            return true;
        }

        return (bool) $user->two_factor_enabled;
    }

    /** Start a new challenge for this person (any earlier one is discarded) and email the code. */
    public function start(User $user): LoginCode
    {
        LoginCode::where('user_id', $user->id)->delete();

        $row = new LoginCode(['user_id' => $user->id, 'challenge' => Str::random(48)]);
        $this->issue($row, $user);

        return $row;
    }

    /** Make a fresh code for an existing challenge, reset its tries, and email it. */
    public function issue(LoginCode $row, User $user): void
    {
        $plain = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $row->fill([
            'code_hash' => $this->hash($plain),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(config('security.code_ttl_minutes')),
            'last_sent_at' => now(),
        ]);
        $row->save();

        try {
            Mail::to($user->email)->send(new LoginCodeMail($user->name, $plain, config('security.code_ttl_minutes')));
        } catch (\Throwable $e) {
            $row->delete();
            throw $e;
        }
    }

    public function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }

    public static function mask(string $email): string
    {
        [$name, $domain] = array_pad(explode('@', $email, 2), 2, '');

        return Str::substr($name, 0, 1).str_repeat('*', max(2, strlen($name) - 1)).'@'.$domain;
    }
}
