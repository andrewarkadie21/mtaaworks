<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\User;
use App\Models\WorkerProfile;
use App\Services\TrustScoreService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TrustScoreTest extends TestCase
{
    use RefreshDatabase;

    public function test_worker_with_no_evidence_stays_at_baseline(): void
    {
        $score = app(TrustScoreService::class)->calculate(0, 0, 0);

        $this->assertEqualsWithDelta(0.5, $score, 0.0001);
    }

    public function test_formula_matches_worked_examples(): void
    {
        $service = app(TrustScoreService::class);

        $this->assertEqualsWithDelta(0.575, $service->calculate(5, 1, 0), 0.0001);
        $this->assertEqualsWithDelta(0.625, $service->calculate(5, 1, 1), 0.0001);
        $this->assertEqualsWithDelta(0.425, $service->calculate(1, 1, 0), 0.0001);
    }

    public function test_more_vouches_never_lower_the_score(): void
    {
        $service = app(TrustScoreService::class);

        $this->assertGreaterThan(
            $service->calculate(0, 0, 1),
            $service->calculate(0, 0, 5)
        );
    }

    public function test_review_and_vouch_update_the_workers_stored_score(): void
    {
        $client = User::create([
            'name' => 'Client',
            'email' => 'c@example.com',
            'password' => 'password123',
            'role' => 'client',
        ]);
        $worker = User::create([
            'name' => 'Worker',
            'email' => 'w@example.com',
            'password' => 'password123',
            'role' => 'worker',
        ]);
        WorkerProfile::create(['user_id' => $worker->id, 'skill_category' => 'plumbing']);

        $job = JobPosting::create([
            'client_id' => $client->id,
            'title' => 'Fix a tap',
            'description' => 'Leaking tap',
            'skill_category' => 'plumbing',
        ]);
        $booking = Booking::create([
            'job_posting_id' => $job->id,
            'worker_id' => $worker->id,
            'status' => 'completed',
        ]);

        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])->assertCreated();
        $this->assertEqualsWithDelta(0.575, (float) $worker->workerProfile()->first()->trust_score, 0.0001);

        $this->postJson("/api/bookings/{$booking->id}/vouch")->assertCreated();
        $profile = $worker->workerProfile()->first();
        $this->assertEqualsWithDelta(0.625, (float) $profile->trust_score, 0.0001);
        $this->assertSame(1, (int) $profile->vouch_count);
    }
}