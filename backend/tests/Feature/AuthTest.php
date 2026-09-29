<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_worker_can_register_and_receives_a_token(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Test Worker',
            'email' => 'worker@example.com',
            'password' => 'password123',
            'role' => 'worker',
            'skill_category' => 'plumbing',
        ]);

        $response->assertStatus(201);
        $response->assertJsonStructure(['user', 'token']);

        $this->assertDatabaseHas('users', [
            'email' => 'worker@example.com',
            'role' => 'worker',
        ]);

        $this->assertDatabaseHas('worker_profiles', [
            'skill_category' => 'plumbing',
        ]);
    }

    public function test_registration_rejects_an_admin_role(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Sneaky',
            'email' => 'sneaky@example.com',
            'password' => 'password123',
            'role' => 'admin',
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['role']);
    }

    public function test_login_fails_with_wrong_password(): void
    {
        User::factory()->create([
            'email' => 'known@example.com',
            'password' => 'correct-password',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'known@example.com',
            'password' => 'wrong-password',
        ]);

        $response->assertStatus(422);
    }

    public function test_me_endpoint_requires_a_token(): void
    {
        $response = $this->getJson('/api/me');

        $response->assertStatus(401);
    }
}
