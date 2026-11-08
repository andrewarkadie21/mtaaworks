<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SetPasswordTest extends TestCase
{
    use RefreshDatabase;

    public function test_google_signup_has_no_password_yet(): void
    {
        config(['google.client_id' => 'test-client-id']);
        Http::fake(['oauth2.googleapis.com/*' => Http::response([
            'aud' => 'test-client-id',
            'iss' => 'https://accounts.google.com',
            'email' => 'amina@example.com',
            'email_verified' => 'true',
            'name' => 'Amina Wanjiru',
            'exp' => (string) (time() + 3600),
        ])]);

        $this->postJson('/api/auth/google', ['credential' => 'tok', 'role' => 'client'])->assertCreated();

        $this->assertFalse((bool) User::where('email', 'amina@example.com')->first()->has_password);
    }

    public function test_google_user_can_set_a_password_and_then_log_in_with_it(): void
    {
        $user = User::factory()->create(['email' => 'amina@example.com', 'role' => 'client', 'has_password' => false]);
        Sanctum::actingAs($user);

        $this->postJson('/api/profile/password/set', [
            'password' => 'brand-new-pass',
            'password_confirmation' => 'brand-new-pass',
        ])->assertOk()->assertJsonPath('has_password', 1);

        $this->assertTrue(Hash::check('brand-new-pass', $user->fresh()->password));

        $this->postJson('/api/login', ['email' => 'amina@example.com', 'password' => 'brand-new-pass'])->assertOk();
    }

    public function test_set_requires_matching_confirmation_and_length(): void
    {
        Sanctum::actingAs(User::factory()->create(['has_password' => false]));

        $this->postJson('/api/profile/password/set', ['password' => 'short', 'password_confirmation' => 'short'])
            ->assertStatus(422)->assertJsonValidationErrors('password');
        $this->postJson('/api/profile/password/set', ['password' => 'long-enough-1', 'password_confirmation' => 'different-1'])
            ->assertStatus(422)->assertJsonValidationErrors('password');
    }

    public function test_user_who_already_has_a_password_cannot_use_set(): void
    {
        $user = User::factory()->create(['has_password' => true]);
        Sanctum::actingAs($user);
        $before = $user->password;

        $this->postJson('/api/profile/password/set', [
            'password' => 'hijack-attempt-1',
            'password_confirmation' => 'hijack-attempt-1',
        ])->assertStatus(422);

        $this->assertSame($before, $user->fresh()->password);
    }

    public function test_guests_are_rejected(): void
    {
        $this->postJson('/api/profile/password/set', ['password' => 'x', 'password_confirmation' => 'x'])->assertUnauthorized();
    }
}
