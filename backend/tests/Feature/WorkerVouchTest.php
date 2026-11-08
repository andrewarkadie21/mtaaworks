<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\User;
use App\Models\WorkerProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WorkerVouchTest extends TestCase
{
    use RefreshDatabase;

    private function worker(string $email): User
    {
        $user = User::create([
            'name' => 'Worker ' . $email,
            'email' => $email,
            'password' => 'password123',
            'role' => 'worker',
        ]);
        WorkerProfile::create(['user_id' => $user->id, 'skill_category' => 'plumbing']);

        return $user;
    }

    private function verifiedWorker(string $email): User
    {
        $worker = $this->worker($email);
        $client = User::create([
            'name' => 'Client',
            'email' => 'client-' . $email,
            'password' => 'password123',
            'role' => 'client',
        ]);
        $job = JobPosting::create([
            'client_id' => $client->id,
            'title' => 'Fix a tap',
            'description' => 'Leaking tap',
            'skill_category' => 'plumbing',
        ]);
        Booking::create(['job_posting_id' => $job->id, 'worker_id' => $worker->id, 'status' => 'completed']);

        return $worker;
    }

    public function test_verified_worker_can_vouch_for_another_worker(): void
    {
        $voucher = $this->verifiedWorker('a@example.com');
        $target = $this->worker('b@example.com');
        Sanctum::actingAs($voucher);

        $this->postJson("/api/workers/{$target->id}/vouch", ['relationship_note' => 'Worked together'])
            ->assertCreated()
            ->assertJsonPath('vouch_count', 1);

        $this->assertDatabaseHas('vouches', [
            'voucher_id' => $voucher->id,
            'vouched_user_id' => $target->id,
        ]);
    }

    public function test_worker_without_a_completed_job_cannot_vouch(): void
    {
        $voucher = $this->worker('a@example.com');
        $target = $this->worker('b@example.com');
        Sanctum::actingAs($voucher);

        $this->postJson("/api/workers/{$target->id}/vouch")->assertForbidden();
    }

    public function test_worker_cannot_vouch_for_themselves(): void
    {
        $voucher = $this->verifiedWorker('a@example.com');
        Sanctum::actingAs($voucher);

        $this->postJson("/api/workers/{$voucher->id}/vouch")->assertStatus(422);
    }

    public function test_cannot_vouch_for_a_client(): void
    {
        $voucher = $this->verifiedWorker('a@example.com');
        $client = User::create([
            'name' => 'Some Client',
            'email' => 'some@example.com',
            'password' => 'password123',
            'role' => 'client',
        ]);
        Sanctum::actingAs($voucher);

        $this->postJson("/api/workers/{$client->id}/vouch")->assertStatus(422);
    }

    public function test_cannot_vouch_twice_for_the_same_worker(): void
    {
        $voucher = $this->verifiedWorker('a@example.com');
        $target = $this->worker('b@example.com');
        Sanctum::actingAs($voucher);

        $this->postJson("/api/workers/{$target->id}/vouch")->assertCreated();
        $this->postJson("/api/workers/{$target->id}/vouch")->assertStatus(422);
    }

    public function test_workers_are_limited_to_three_vouches_a_day(): void
    {
        $voucher = $this->verifiedWorker('a@example.com');
        $targets = [
            $this->worker('t1@example.com'),
            $this->worker('t2@example.com'),
            $this->worker('t3@example.com'),
            $this->worker('t4@example.com'),
        ];
        Sanctum::actingAs($voucher);

        foreach (array_slice($targets, 0, 3) as $target) {
            $this->postJson("/api/workers/{$target->id}/vouch")->assertCreated();
        }

        $this->postJson("/api/workers/{$targets[3]->id}/vouch")->assertStatus(429);
    }

    public function test_community_figure_can_vouch_without_a_completed_job(): void
    {
        $figure = User::create([
            'name' => 'Chief',
            'email' => 'chief@example.com',
            'password' => 'password123',
            'role' => 'client',
        ]);
        $figure->is_community_figure = true;
        $figure->save();
        $target = $this->worker('b@example.com');
        Sanctum::actingAs($figure);

        $this->postJson("/api/workers/{$target->id}/vouch")->assertCreated();
    }

    public function test_ordinary_client_cannot_use_this_endpoint(): void
    {
        $client = User::create([
            'name' => 'Client',
            'email' => 'client@example.com',
            'password' => 'password123',
            'role' => 'client',
        ]);
        $target = $this->worker('b@example.com');
        Sanctum::actingAs($client);

        $this->postJson("/api/workers/{$target->id}/vouch")->assertForbidden();
    }

    public function test_guests_cannot_vouch(): void
    {
        $target = $this->worker('b@example.com');

        $this->postJson("/api/workers/{$target->id}/vouch")->assertStatus(401);
    }
}