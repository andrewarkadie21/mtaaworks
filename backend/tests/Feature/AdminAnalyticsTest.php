<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\Review;
use App\Models\User;
use App\Models\WorkerProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminAnalyticsTest extends TestCase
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

    private function job(User $client, string $category = 'plumbing', string $title = 'Fix a tap'): JobPosting
    {
        return JobPosting::create([
            'client_id' => $client->id,
            'title' => $title,
            'description' => 'Needs doing',
            'skill_category' => $category,
        ]);
    }

    private function booking(JobPosting $job, User $worker, string $status): Booking
    {
        return Booking::create([
            'job_posting_id' => $job->id,
            'worker_id' => $worker->id,
            'status' => $status,
            'completed_at' => $status === 'completed' ? now() : null,
        ]);
    }

    public function test_non_admins_are_refused(): void
    {
        Sanctum::actingAs($this->user('client', 'c@example.com'));

        $this->getJson('/api/admin/analytics')->assertForbidden();
        $this->getJson('/api/admin/insights')->assertForbidden();
    }

    public function test_dashboard_cards_compare_this_period_with_the_last(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $this->user('client', 'c@example.com');
        $this->user('worker', 'w@example.com');
        $yesterday = $this->user('client', 'old@example.com');
        $yesterday->created_at = now()->subDay();
        $yesterday->save();
        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/admin/analytics?period=day')->assertOk();

        $this->assertSame(3, $response->json('cards.new_people.value'));
        $this->assertSame(1, $response->json('cards.new_people.previous'));
        $this->assertEqualsWithDelta(200.0, $response->json('cards.new_people.change'), 0.01);
        $this->assertSame(4, $response->json('cards.total_people.value'));
        $this->assertEqualsWithDelta(300.0, $response->json('cards.total_people.change'), 0.01);

        $people = $response->json('series.people');
        $this->assertCount(14, $people);
        $this->assertSame(3, $people[13]);
        $this->assertSame(1, $people[12]);
        $this->assertNotEmpty($response->json('recent'));
    }

    public function test_period_sets_the_number_of_buckets(): void
    {
        Sanctum::actingAs($this->user('admin', 'admin@example.com'));

        $this->assertCount(8, $this->getJson('/api/admin/analytics?period=week')->json('series.labels'));
        $this->assertCount(12, $this->getJson('/api/admin/analytics?period=month')->json('series.labels'));
        $this->assertCount(8, $this->getJson('/api/admin/analytics')->json('series.labels'));

        $this->getJson('/api/admin/analytics?period=year')->assertStatus(422);
    }

    public function test_completed_bookings_are_counted_by_completion_date(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $client = $this->user('client', 'c@example.com');
        $worker = $this->user('worker', 'w@example.com');
        $this->booking($this->job($client), $worker, 'completed');
        $this->booking($this->job($client), $worker, 'pending');
        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/admin/analytics?period=week')->assertOk();

        $this->assertSame(1, $response->json('cards.bookings_completed.value'));
        $this->assertSame(2, $response->json('cards.jobs_posted.value'));
    }

    public function test_insights_show_the_booking_funnel_and_rates(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $client = $this->user('client', 'c@example.com');
        $worker = $this->user('worker', 'w@example.com');
        $this->booking($this->job($client), $worker, 'completed');
        $this->booking($this->job($client), $worker, 'pending');
        $this->job($client);
        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/admin/insights')->assertOk();

        $funnel = collect($response->json('funnel'))->pluck('count', 'key')->all();
        $this->assertSame(['posted' => 3, 'requested' => 2, 'accepted' => 1, 'completed' => 1], $funnel);

        $this->assertEqualsWithDelta(100.0, $response->json('rates.acceptance'), 0.01);
        $this->assertEqualsWithDelta(100.0, $response->json('rates.completion'), 0.01);
        $this->assertNotNull($response->json('rates.average_hours_to_complete'));
    }

    public function test_insights_merge_skill_categories_ignoring_case(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $client = $this->user('client', 'c@example.com');
        $this->user('worker', 'w@example.com');
        $this->job($client, 'Plumbing');
        $this->job($client, 'plumbing');
        Sanctum::actingAs($admin);

        $categories = collect($this->getJson('/api/admin/insights')->assertOk()->json('categories'));
        $plumbing = $categories->firstWhere('category', 'Plumbing');

        $this->assertSame(1, $categories->count());
        $this->assertSame(2, $plumbing['jobs']);
        $this->assertSame(1, $plumbing['workers']);
    }

    public function test_insights_summarise_trust_and_ratings(): void
    {
        $admin = $this->user('admin', 'admin@example.com');
        $client = $this->user('client', 'c@example.com');
        $high = $this->user('worker', 'high@example.com', 'High Trust');
        $low = $this->user('worker', 'low@example.com', 'Low Trust');
        $banned = $this->user('worker', 'banned@example.com', 'Suspended Worker');

        WorkerProfile::where('user_id', $high->id)->update(['trust_score' => 0.9]);
        WorkerProfile::where('user_id', $low->id)->update(['trust_score' => 0.1]);
        WorkerProfile::where('user_id', $banned->id)->update(['trust_score' => 0.95]);
        $banned->suspended_at = now();
        $banned->save();

        foreach ([[$high, 5], [$low, 3]] as [$worker, $rating]) {
            $booking = $this->booking($this->job($client), $worker, 'completed');
            Review::create([
                'booking_id' => $booking->id,
                'reviewer_id' => $client->id,
                'reviewed_user_id' => $worker->id,
                'rating' => $rating,
            ]);
        }
        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/admin/insights')->assertOk();

        $this->assertSame([1, 0, 0, 0, 1], $response->json('trust.buckets'));
        $this->assertSame('High Trust', $response->json('trust.top.0.name'));
        $this->assertCount(2, $response->json('trust.top'));

        $this->assertSame([0, 0, 1, 0, 1], $response->json('ratings.distribution'));
        $this->assertSame(2, $response->json('ratings.total'));
        $this->assertEqualsWithDelta(4.0, $response->json('ratings.average'), 0.01);
    }
}
