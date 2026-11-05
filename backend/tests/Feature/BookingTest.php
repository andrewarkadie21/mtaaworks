<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookingTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(string $role, string $email, string $name = 'Test User'): User
    {
        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
        ]);

        if ($role === 'worker') {
            WorkerProfile::create([
                'user_id' => $user->id,
                'skill_category' => 'plumbing',
            ]);
        }

        return $user;
    }

    private function makeJob(User $client): JobPosting
    {
        return JobPosting::create([
            'client_id' => $client->id,
            'title' => 'Fix a tap',
            'description' => 'Leaking kitchen tap',
            'skill_category' => 'plumbing',
        ]);
    }

    private function makeBooking(JobPosting $job, User $worker, string $status = 'pending'): Booking
    {
        return Booking::create([
            'job_posting_id' => $job->id,
            'worker_id' => $worker->id,
            'status' => $status,
        ]);
    }

    public function test_client_can_request_a_worker(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        Sanctum::actingAs($client);

        $this->postJson("/api/jobs/{$job->id}/bookings", ['worker_id' => $worker->id])
            ->assertCreated()
            ->assertJsonPath('status', 'pending')
            ->assertJsonPath('worker.id', $worker->id);

        $this->assertDatabaseHas('bookings', [
            'job_posting_id' => $job->id,
            'worker_id' => $worker->id,
            'status' => 'pending',
        ]);
    }

    public function test_client_cannot_request_for_someone_elses_job(): void
    {
        $owner = $this->makeUser('client', 'owner@example.com');
        $other = $this->makeUser('client', 'other@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($owner);
        Sanctum::actingAs($other);

        $this->postJson("/api/jobs/{$job->id}/bookings", ['worker_id' => $worker->id])
            ->assertForbidden();
    }

    public function test_job_allows_only_one_active_request(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $first = $this->makeUser('worker', 'w1@example.com');
        $second = $this->makeUser('worker', 'w2@example.com');
        $job = $this->makeJob($client);
        $this->makeBooking($job, $first);
        Sanctum::actingAs($client);

        $this->postJson("/api/jobs/{$job->id}/bookings", ['worker_id' => $second->id])
            ->assertStatus(422);
    }

    public function test_unavailable_worker_cannot_be_requested(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $worker->workerProfile->update(['is_available' => false]);
        $job = $this->makeJob($client);
        Sanctum::actingAs($client);

        $this->postJson("/api/jobs/{$job->id}/bookings", ['worker_id' => $worker->id])
            ->assertStatus(422);
    }

    public function test_worker_can_accept_a_request(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker);
        Sanctum::actingAs($worker);

        $this->postJson("/api/bookings/{$booking->id}/accept")
            ->assertOk()
            ->assertJsonPath('status', 'confirmed');

        $this->assertSame('booked', $job->fresh()->status);
    }

    public function test_another_worker_cannot_accept(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $intruder = $this->makeUser('worker', 'x@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker);
        Sanctum::actingAs($intruder);

        $this->postJson("/api/bookings/{$booking->id}/accept")->assertForbidden();
    }

    public function test_declining_keeps_the_job_open(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker);
        Sanctum::actingAs($worker);

        $this->postJson("/api/bookings/{$booking->id}/decline")
            ->assertOk()
            ->assertJsonPath('status', 'cancelled');

        $this->assertSame('open', $job->fresh()->status);
    }

    public function test_client_cancelling_a_confirmed_booking_reopens_the_job(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $job->status = 'booked';
        $job->save();
        $booking = $this->makeBooking($job, $worker, 'confirmed');
        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/cancel")
            ->assertOk()
            ->assertJsonPath('status', 'cancelled');

        $this->assertSame('open', $job->fresh()->status);
    }

    public function test_worker_can_complete_a_confirmed_booking(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker, 'confirmed');
        Sanctum::actingAs($worker);

        $this->postJson("/api/bookings/{$booking->id}/complete")
            ->assertOk()
            ->assertJsonPath('status', 'completed');

        $this->assertNotNull($booking->fresh()->completed_at);
        $this->assertSame('completed', $job->fresh()->status);
    }

    public function test_pending_booking_cannot_be_completed(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker, 'pending');
        Sanctum::actingAs($worker);

        $this->postJson("/api/bookings/{$booking->id}/complete")->assertStatus(422);
    }

    public function test_client_can_review_a_completed_job_once(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker, 'completed');
        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5, 'comment' => 'Great work'])
            ->assertCreated()
            ->assertJsonPath('review.rating', 5);

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 4])
            ->assertStatus(422);
    }

    public function test_rating_must_be_between_one_and_five(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker, 'completed');
        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 6])
            ->assertStatus(422)
            ->assertJsonValidationErrors('rating');
    }

    public function test_cannot_review_before_completion(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker, 'confirmed');
        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])
            ->assertStatus(422);
    }

    public function test_worker_cannot_review_their_own_job(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker, 'completed');
        Sanctum::actingAs($worker);

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])
            ->assertForbidden();
    }

    public function test_client_can_vouch_once_and_vouch_count_increases(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $booking = $this->makeBooking($job, $worker, 'completed');
        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/vouch", ['relationship_note' => 'Fixed my tap'])
            ->assertCreated()
            ->assertJsonPath('vouched', true);

        $this->assertSame(1, (int) $worker->workerProfile()->first()->vouch_count);
        $this->assertSame(1, Vouch::count());

        $this->postJson("/api/bookings/{$booking->id}/vouch")->assertStatus(422);

        $this->assertSame(1, (int) $worker->workerProfile()->first()->vouch_count);
    }

    public function test_booking_list_is_scoped_by_role(): void
    {
        $client = $this->makeUser('client', 'c@example.com');
        $otherClient = $this->makeUser('client', 'other@example.com');
        $worker = $this->makeUser('worker', 'w@example.com');
        $job = $this->makeJob($client);
        $this->makeBooking($job, $worker);

        Sanctum::actingAs($client);
        $this->getJson('/api/bookings')->assertOk()->assertJsonCount(1);

        Sanctum::actingAs($otherClient);
        $this->getJson('/api/bookings')->assertOk()->assertJsonCount(0);

        Sanctum::actingAs($worker);
        $this->getJson('/api/bookings')->assertOk()->assertJsonCount(1);
    }
}