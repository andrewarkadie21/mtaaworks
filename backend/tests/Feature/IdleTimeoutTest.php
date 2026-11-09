<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class IdleTimeoutTest extends TestCase
{
    use RefreshDatabase;

    private function tokenFor(User $user): string
    {
        return $user->createToken('mtaaworks-token')->plainTextToken;
    }

    public function test_active_use_keeps_the_session_alive(): void
    {
        $plain = $this->tokenFor(User::factory()->create(['role' => 'client']));

        $this->withToken($plain)->getJson('/api/me')->assertOk();
        $this->travel(20)->minutes();
        $this->withToken($plain)->getJson('/api/me')->assertOk();
        $this->travel(20)->minutes();
        $this->withToken($plain)->getJson('/api/me')->assertOk();
    }

    public function test_idle_client_is_logged_out_after_30_minutes(): void
    {
        $user = User::factory()->create(['role' => 'client']);
        $plain = $this->tokenFor($user);

        $this->withToken($plain)->getJson('/api/me')->assertOk();
        $this->travel(31)->minutes();
        $this->withToken($plain)->getJson('/api/me')->assertStatus(401);

        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_idle_admin_is_logged_out_after_15_minutes(): void
    {
        $plain = $this->tokenFor(User::factory()->create(['role' => 'admin']));

        $this->withToken($plain)->getJson('/api/me')->assertOk();
        $this->travel(16)->minutes();
        $this->withToken($plain)->getJson('/api/me')->assertStatus(401);
    }

    public function test_background_notification_checks_do_not_keep_a_session_alive(): void
    {
        $plain = $this->tokenFor(User::factory()->create(['role' => 'client']));

        $this->withToken($plain)->getJson('/api/me')->assertOk();
        $this->travel(20)->minutes();
        $this->withToken($plain)->getJson('/api/notifications')->assertOk();
        $this->travel(11)->minutes();
        $this->withToken($plain)->getJson('/api/notifications')->assertStatus(401);
    }
}
