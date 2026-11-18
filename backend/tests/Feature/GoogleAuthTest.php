<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GoogleAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['google.client_id' => 'test-client-id']);
    }

    private function fakeGoogle(array $override = [], int $status = 200): void
    {
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(array_merge([
                'aud' => 'test-client-id',
                'iss' => 'https://accounts.google.com',
                'email' => 'amina@example.com',
                'email_verified' => 'true',
                'name' => 'Amina Wanjiru',
                'exp' => (string) (time() + 3600),
            ], $override), $status),
        ]);
    }

    public function test_existing_user_is_logged_in(): void
    {
        $this->fakeGoogle();
        $user = User::factory()->create(['email' => 'amina@example.com', 'role' => 'client']);

        $this->postJson('/api/auth/google', ['credential' => 'tok'])
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonStructure(['token']);
    }

    public function test_unknown_email_needs_signup_and_creates_nothing(): void
    {
        $this->fakeGoogle();

        $this->postJson('/api/auth/google', ['credential' => 'tok'])
            ->assertOk()
            ->assertJson(['status' => 'needs_signup', 'email' => 'amina@example.com', 'name' => 'Amina Wanjiru']);

        $this->assertDatabaseMissing('users', ['email' => 'amina@example.com']);
    }

    public function test_new_client_is_created(): void
    {
        $this->fakeGoogle();

        $this->postJson('/api/auth/google', ['credential' => 'tok', 'role' => 'client'])
            ->assertCreated()
            ->assertJsonPath('user.role', 'client')
            ->assertJsonStructure(['token']);

        $this->assertDatabaseHas('users', ['email' => 'amina@example.com', 'role' => 'client']);
    }

    public function test_new_worker_gets_a_profile(): void
    {
        $this->fakeGoogle();

        $this->postJson('/api/auth/google', ['credential' => 'tok', 'role' => 'worker', 'skill_category' => 'plumbing'])
            ->assertCreated()
            ->assertJsonPath('user.worker_profile.skill_category', 'Plumbing');
    }

    public function test_worker_without_skill_is_rejected(): void
    {
        $this->fakeGoogle();

        $this->postJson('/api/auth/google', ['credential' => 'tok', 'role' => 'worker'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('skill_category');

        $this->assertDatabaseMissing('users', ['email' => 'amina@example.com']);
    }

    public function test_token_for_another_app_is_rejected(): void
    {
        $this->fakeGoogle(['aud' => 'someone-elses-client']);

        $this->postJson('/api/auth/google', ['credential' => 'tok', 'role' => 'client'])->assertStatus(422);
        $this->assertDatabaseMissing('users', ['email' => 'amina@example.com']);
    }

    public function test_unverified_email_is_rejected(): void
    {
        $this->fakeGoogle(['email_verified' => 'false']);

        $this->postJson('/api/auth/google', ['credential' => 'tok', 'role' => 'client'])->assertStatus(422);
    }

    public function test_invalid_token_is_rejected(): void
    {
        $this->fakeGoogle(['error' => 'invalid_token'], 400);

        $this->postJson('/api/auth/google', ['credential' => 'bad'])->assertStatus(422);
    }

    public function test_admin_cannot_use_google(): void
    {
        $this->fakeGoogle();
        User::factory()->create(['email' => 'amina@example.com', 'role' => 'admin']);

        $this->postJson('/api/auth/google', ['credential' => 'tok'])->assertForbidden();
    }

    public function test_suspended_user_cannot_use_google(): void
    {
        $this->fakeGoogle();
        User::factory()->create(['email' => 'amina@example.com', 'role' => 'client', 'suspended_at' => now()]);

        $this->postJson('/api/auth/google', ['credential' => 'tok'])->assertForbidden();
    }
}
