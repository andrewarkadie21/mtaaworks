<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\WorkerProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    private function makeClient(string $email = 'client@example.com'): User
    {
        return User::create([
            'name' => 'Client One',
            'email' => $email,
            'password' => 'password123',
            'role' => 'client',
        ]);
    }

    private function makeWorker(string $name, string $email, int $vouches = 0): User
    {
        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => 'password123',
            'role' => 'worker',
        ]);

        $profile = WorkerProfile::create([
            'user_id' => $user->id,
            'skill_category' => 'plumbing',
        ]);
        $profile->is_available = true;
        $profile->vouch_count = $vouches;
        $profile->save();

        return $user;
    }

    public function test_client_can_update_details(): void
    {
        $user = $this->makeClient();
        Sanctum::actingAs($user);

        $this->patchJson('/api/profile', ['name' => 'New Name', 'phone' => '0712345678'])
            ->assertOk()
            ->assertJsonPath('name', 'New Name')
            ->assertJsonPath('phone', '0712345678');
    }

    public function test_email_must_be_unique(): void
    {
        $this->makeClient('taken@example.com');
        $user = $this->makeClient('mine@example.com');
        Sanctum::actingAs($user);

        $this->patchJson('/api/profile', ['email' => 'taken@example.com'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');
    }

    public function test_worker_can_update_profile_fields(): void
    {
        $user = $this->makeWorker('Wanjiku', 'wanjiku@example.com');
        Sanctum::actingAs($user);

        $this->patchJson('/api/profile', [
            'location' => 'Kasarani',
            'bio' => 'Ten years fixing taps.',
            'is_available' => false,
        ])->assertOk();

        $profile = $user->workerProfile()->first();
        $this->assertSame('Kasarani', $profile->location);
        $this->assertSame('Ten years fixing taps.', $profile->bio);
        $this->assertFalse((bool) $profile->is_available);
    }

    public function test_worker_skill_must_be_a_listed_skill(): void
    {
        $user = $this->makeWorker('Wanjiku', 'wanjiku@example.com');
        Sanctum::actingAs($user);

        $this->patchJson('/api/profile', ['skill_category' => 'welding'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('skill_category');

        $this->patchJson('/api/profile', ['skill_category' => 'house cleaning'])->assertOk();
        $this->assertSame('House Cleaning', $user->workerProfile()->first()->skill_category);
    }

    public function test_password_change_needs_correct_current_password(): void
    {
        Sanctum::actingAs($this->makeClient());

        $this->putJson('/api/profile/password', [
            'current_password' => 'wrong-password',
            'password' => 'newpassword1',
            'password_confirmation' => 'newpassword1',
        ])->assertStatus(422)->assertJsonValidationErrors('current_password');
    }

    public function test_password_can_be_changed(): void
    {
        $user = $this->makeClient();
        Sanctum::actingAs($user);

        $this->putJson('/api/profile/password', [
            'current_password' => 'password123',
            'password' => 'newpassword1',
            'password_confirmation' => 'newpassword1',
        ])->assertOk();

        $this->assertTrue(Hash::check('newpassword1', $user->fresh()->password));
    }

    public function test_top_workers_are_ordered_by_vouches(): void
    {
        $this->makeWorker('Few Vouches', 'few@example.com', 1);
        $this->makeWorker('Most Vouched', 'most@example.com', 5);
        Sanctum::actingAs($this->makeClient());

        $this->getJson('/api/workers/top')
            ->assertOk()
            ->assertJsonPath('0.name', 'Most Vouched')
            ->assertJsonPath('1.name', 'Few Vouches');
    }

    public function test_guests_cannot_see_top_workers(): void
    {
        $this->getJson('/api/workers/top')->assertStatus(401);
    }
}