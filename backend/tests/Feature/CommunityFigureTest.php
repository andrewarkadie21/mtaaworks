<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CommunityFigureTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role),
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
        ]);
    }

    public function test_admin_can_verify_a_community_figure(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $person = $this->user('client', 'chief@example.com');
        Sanctum::actingAs($admin);

        $this->patchJson("/api/admin/users/{$person->id}/community-figure", ['is_community_figure' => true])
            ->assertOk()
            ->assertJsonPath('is_community_figure', true);

        $this->assertTrue((bool) $person->fresh()->is_community_figure);
    }

    public function test_non_admin_cannot_verify_a_community_figure(): void
    {
        $client = $this->user('client', 'client@example.com');
        $person = $this->user('client', 'chief@example.com');
        Sanctum::actingAs($client);

        $this->patchJson("/api/admin/users/{$person->id}/community-figure", ['is_community_figure' => true])
            ->assertForbidden();

        $this->assertFalse((bool) $person->fresh()->is_community_figure);
    }

    public function test_the_flag_is_required(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $person = $this->user('client', 'chief@example.com');
        Sanctum::actingAs($admin);

        $this->patchJson("/api/admin/users/{$person->id}/community-figure", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors('is_community_figure');
    }
}