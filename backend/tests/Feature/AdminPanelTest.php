<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use App\Services\TrustScoreService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role, string $email, ?string $name = null): User
    {
        $user = User::create([
            'name' => $name ?? ucfirst($role) . ' ' . $email,
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
        ]);

        if ($role === 'worker') {
            WorkerProfile::create(['user_id' => $user->id, 'skill_category' => 'plumbing']);
        }

        return $user;
    }

    private function booking(User $client, User $worker, string $status = 'pending'): Booking
    {
        $job = JobPosting::create([
            'client_id' => $client->id,
            'title' => 'Fix a tap',
            'description' => 'Leaking tap',
            'skill_category' => 'plumbing',
        ]);

        return Booking::create([
            'job_posting_id' => $job->id,
            'worker_id' => $worker->id,
            'status' => $status,
        ]);
    }

    public function test_non_admins_are_refused(): void
    {
        $client = $this->user('client', 'c@example.com');
        Sanctum::actingAs($client);

        $this->getJson('/api/admin/stats')->assertForbidden();
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->getJson('/api/admin/vouches')->assertForbidden();
        $this->patchJson("/api/admin/users/{$client->id}/suspend", ['suspended' => true])->assertForbidden();
    }

    public function test_stats_summarise_the_platform(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $client = $this->user('client', 'c1@example.com');
        $this->user('client', 'c2@example.com');
        $worker = $this->user('worker', 'w@example.com');
        $this->booking($client, $worker, 'pending');
        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/admin/stats')
            ->assertOk()
            ->assertJsonPath('users.total', 4)
            ->assertJsonPath('users.workers', 1)
            ->assertJsonPath('users.clients', 2)
            ->assertJsonPath('users.admins', 1)
            ->assertJsonPath('bookings.pending', 1)
            ->assertJsonPath('jobs.open', 1)
            ->assertJsonCount(8, 'weekly.labels')
            ->assertJsonCount(8, 'weekly.users');

        $this->assertSame(4, array_sum($response->json('weekly.users')));
        $this->assertSame(1, array_sum($response->json('weekly.bookings')));
    }

    public function test_mutual_vouches_are_counted_once(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $a = $this->user('worker', 'a@example.com');
        $b = $this->user('worker', 'b@example.com');
        $c = $this->user('worker', 'c@example.com');
        Vouch::create(['voucher_id' => $a->id, 'vouched_user_id' => $b->id]);
        Vouch::create(['voucher_id' => $b->id, 'vouched_user_id' => $a->id]);
        Vouch::create(['voucher_id' => $a->id, 'vouched_user_id' => $c->id]);
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/stats')
            ->assertOk()
            ->assertJsonPath('vouches.total', 3)
            ->assertJsonPath('vouches.mutual_pairs', 1);

        $recent = $this->getJson('/api/admin/vouches')->assertOk()->json();
        $mutualFlags = collect($recent)->pluck('mutual')->filter()->count();
        $this->assertSame(2, $mutualFlags);
    }

    public function test_users_can_be_searched_and_filtered(): void
    {
        $admin = $this->user('admin', 'admin@example.com', 'Chief Admin');
        $this->user('client', 'alice@example.com', 'Alice Wanjiru');
        $this->user('worker', 'bob@example.com', 'Bob Otieno');
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/users?search=alice')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.name', 'Alice Wanjiru');

        $this->getJson('/api/admin/users?role=worker')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.worker.skill_category', 'plumbing');
    }

    public function test_suspending_blocks_login_and_revokes_tokens(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $client = $this->user('client', 'c@example.com');
        $client->createToken('test');
        Sanctum::actingAs($admin);

        $this->patchJson("/api/admin/users/{$client->id}/suspend", ['suspended' => true, 'reason' => 'Fake reviews'])
            ->assertOk()
            ->assertJsonPath('suspension_reason', 'Fake reviews');

        $this->assertSame(0, $client->tokens()->count());

        $this->postJson('/api/login', ['email' => 'c@example.com', 'password' => 'password123'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');
    }

    public function test_reinstated_user_can_log_in_again(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $client = $this->user('client', 'c@example.com');
        $client->suspended_at = now();
        $client->save();
        Sanctum::actingAs($admin);

        $this->patchJson("/api/admin/users/{$client->id}/suspend", ['suspended' => false])
            ->assertOk()
            ->assertJsonPath('suspended_at', null);

        $this->postJson('/api/login', ['email' => 'c@example.com', 'password' => 'password123'])
            ->assertOk()
            ->assertJsonStructure(['token']);
    }

    public function test_admins_cannot_suspend_themselves_or_other_admins(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $other = $this->user('admin', 'other@example.com');
        Sanctum::actingAs($admin);

        $this->patchJson("/api/admin/users/{$admin->id}/suspend", ['suspended' => true])->assertStatus(422);
        $this->patchJson("/api/admin/users/{$other->id}/suspend", ['suspended' => true])->assertStatus(422);
    }

    public function test_suspended_worker_is_hidden_from_top_workers(): void
    {
        $client = $this->user('client', 'c@example.com');
        $worker = $this->user('worker', 'w@example.com');
        Sanctum::actingAs($client);

        $this->getJson('/api/workers/top')->assertOk()->assertJsonCount(1);

        $worker->suspended_at = now();
        $worker->save();

        $this->getJson('/api/workers/top')->assertOk()->assertJsonCount(0);
    }

    public function test_suspending_a_worker_cancels_their_pending_requests(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $client = $this->user('client', 'c@example.com');
        $worker = $this->user('worker', 'w@example.com');
        $booking = $this->booking($client, $worker, 'pending');
        Sanctum::actingAs($admin);

        $this->patchJson("/api/admin/users/{$worker->id}/suspend", ['suspended' => true])->assertOk();

        $this->assertSame('cancelled', $booking->fresh()->status);
    }

    public function test_vouches_from_suspended_users_are_not_sent_to_the_engine(): void
    {
        config(['services.ml.trust_enabled' => true]);

        $voucher = $this->user('worker', 'v@example.com');
        $target = $this->user('worker', 't@example.com');
        Vouch::create(['voucher_id' => $voucher->id, 'vouched_user_id' => $target->id]);
        $voucher->suspended_at = now();
        $voucher->save();

        Http::fake(['*' => Http::response(['scores' => [
            ['worker_id' => $voucher->id, 'score' => 0.5],
            ['worker_id' => $target->id, 'score' => 0.5],
        ]], 200)]);

        app(TrustScoreService::class)->refreshAll();

        Http::assertSent(fn ($request) => $request->data()['vouches'] === []);
    }
}