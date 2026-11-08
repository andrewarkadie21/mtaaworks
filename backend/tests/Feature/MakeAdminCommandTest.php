<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\WorkerProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MakeAdminCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_creates_a_new_administrator(): void
    {
        $this->artisan('mtaaworks:make-admin', [
            'email' => 'admin@example.com',
            '--name' => 'Chief Admin',
            '--password' => 'password123',
        ])->assertSuccessful();

        $this->assertDatabaseHas('users', [
            'email' => 'admin@example.com',
            'role' => 'admin',
            'name' => 'Chief Admin',
        ]);
    }

    public function test_promotes_an_existing_client(): void
    {
        User::create([
            'name' => 'Client',
            'email' => 'client@example.com',
            'password' => 'password123',
            'role' => 'client',
        ]);

        $this->artisan('mtaaworks:make-admin', ['email' => 'client@example.com'])->assertSuccessful();

        $this->assertDatabaseHas('users', ['email' => 'client@example.com', 'role' => 'admin']);
    }

    public function test_refuses_to_promote_a_worker(): void
    {
        $worker = User::create([
            'name' => 'Worker',
            'email' => 'worker@example.com',
            'password' => 'password123',
            'role' => 'worker',
        ]);
        WorkerProfile::create(['user_id' => $worker->id, 'skill_category' => 'plumbing']);

        $this->artisan('mtaaworks:make-admin', ['email' => 'worker@example.com'])->assertFailed();

        $this->assertDatabaseHas('users', ['email' => 'worker@example.com', 'role' => 'worker']);
    }

    public function test_rejects_a_short_password(): void
    {
        $this->artisan('mtaaworks:make-admin', [
            'email' => 'admin@example.com',
            '--password' => 'short',
        ])->assertFailed();

        $this->assertDatabaseMissing('users', ['email' => 'admin@example.com']);
    }
}