<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\Review;
use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WorkerProfileTest extends TestCase
{
    use RefreshDatabase;

    private function person(string $role, string $email, string $name, array $profile = []): User
    {
        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
        ]);

        if ($role === 'worker') {
            WorkerProfile::create(array_merge(['user_id' => $user->id, 'skill_category' => 'plumbing'], $profile));
        }

        return $user;
    }

    private function trust(User $worker, float $score): void
    {
        WorkerProfile::where('user_id', $worker->id)->update(['trust_score' => $score]);
    }

    private function completedJob(User $client, User $worker): Booking
    {
        $job = JobPosting::create([
            'client_id' => $client->id,
            'title' => 'Fix a tap',
            'description' => 'Leaking',
            'skill_category' => 'plumbing',
        ]);

        return Booking::create([
            'job_posting_id' => $job->id,
            'worker_id' => $worker->id,
            'status' => 'completed',
            'completed_at' => now(),
        ]);
    }

    public function test_login_is_required(): void
    {
        $worker = $this->person('worker', 'w@example.com', 'Wanjiru Kamau');

        $this->getJson('/api/workers')->assertUnauthorized();
        $this->getJson("/api/workers/{$worker->id}")->assertUnauthorized();
    }

    public function test_browse_lists_best_trusted_first_and_hides_suspended_workers(): void
    {
        $client = $this->person('client', 'c@example.com', 'Client One');
        $high = $this->person('worker', 'high@example.com', 'High Trust');
        $low = $this->person('worker', 'low@example.com', 'Low Trust');
        $banned = $this->person('worker', 'banned@example.com', 'Suspended Person');
        $this->trust($high, 0.9);
        $this->trust($low, 0.4);
        $this->trust($banned, 0.99);
        $banned->suspended_at = now();
        $banned->save();
        Sanctum::actingAs($client);

        $response = $this->getJson('/api/workers')->assertOk();

        $this->assertSame(['High Trust', 'Low Trust'], collect($response->json('data'))->pluck('name')->all());
        $this->assertSame(2, $response->json('total'));
        $this->assertSame(['plumbing'], $response->json('skills'));
    }

    public function test_browse_can_search_filter_and_sort(): void
    {
        $client = $this->person('client', 'c@example.com', 'Client One');
        $tap = $this->person('worker', 'tap@example.com', 'Peter Mwangi', ['location' => 'Kibera']);
        $paint = $this->person('worker', 'paint@example.com', 'Grace Atieno', ['skill_category' => 'Painting', 'location' => 'Githurai', 'is_available' => false]);
        $this->trust($tap, 0.5);
        $this->trust($paint, 0.8);
        WorkerProfile::where('user_id', $paint->id)->update(['vouch_count' => 1]);
        WorkerProfile::where('user_id', $tap->id)->update(['vouch_count' => 6]);
        Sanctum::actingAs($client);

        $names = fn (string $query) => collect($this->getJson("/api/workers{$query}")->assertOk()->json('data'))->pluck('name')->all();

        $this->assertSame(['Peter Mwangi'], $names('?q=kibera'));
        $this->assertSame(['Grace Atieno'], $names('?q=grace'));
        $this->assertSame(['Grace Atieno'], $names('?skill=painting'));
        $this->assertSame(['Peter Mwangi'], $names('?available=1'));
        $this->assertSame(['Grace Atieno', 'Peter Mwangi'], $names('?sort=trust'));
        $this->assertSame(['Peter Mwangi', 'Grace Atieno'], $names('?sort=vouches'));
        $this->getJson('/api/workers?sort=random')->assertStatus(422);
    }

    public function test_profile_shows_details_reviews_and_who_vouched(): void
    {
        $client = $this->person('client', 'c@example.com', 'Brian Kamau Otieno');
        $worker = $this->person('worker', 'w@example.com', 'Wanjiru Kamau', ['bio' => 'Plumber for ten years', 'location' => 'Kibera']);
        $friend = $this->person('worker', 'f@example.com', 'Mary Njeri Wambui');
        $banned = $this->person('worker', 'b@example.com', 'Banned Voucher');
        $banned->suspended_at = now();
        $banned->save();

        $booking = $this->completedJob($client, $worker);
        Review::create([
            'booking_id' => $booking->id,
            'reviewer_id' => $client->id,
            'reviewed_user_id' => $worker->id,
            'rating' => 5,
            'comment' => 'Fast and tidy',
        ]);
        Vouch::create(['voucher_id' => $friend->id, 'vouched_user_id' => $worker->id, 'relationship_note' => 'Worked together']);
        Vouch::create(['voucher_id' => $banned->id, 'vouched_user_id' => $worker->id]);
        Sanctum::actingAs($client);

        $response = $this->getJson("/api/workers/{$worker->id}")->assertOk();

        $response->assertJsonPath('worker.name', 'Wanjiru Kamau')
            ->assertJsonPath('worker.bio', 'Plumber for ten years')
            ->assertJsonPath('stats.completed_jobs', 1)
            ->assertJsonPath('stats.review_count', 1)
            ->assertJsonPath('reviews.0.rating', 5)
            ->assertJsonPath('reviews.0.reviewer', 'Brian O.')
            ->assertJsonCount(1, 'vouchers')
            ->assertJsonPath('vouchers.0.name', 'Mary W.')
            ->assertJsonPath('vouchers.0.kind', 'worker');
        $this->assertEqualsWithDelta(5.0, $response->json('stats.average_rating'), 0.01);
        $this->assertArrayNotHasKey('email', $response->json('worker'));
    }

    public function test_only_active_workers_have_profiles(): void
    {
        $client = $this->person('client', 'c@example.com', 'Client One');
        $banned = $this->person('worker', 'banned@example.com', 'Banned Worker');
        $banned->suspended_at = now();
        $banned->save();
        Sanctum::actingAs($client);

        $this->getJson("/api/workers/{$client->id}")->assertNotFound();
        $this->getJson("/api/workers/{$banned->id}")->assertNotFound();
    }

    public function test_a_worker_who_finished_a_job_can_vouch_and_then_sees_it_recorded(): void
    {
        $client = $this->person('client', 'c@example.com', 'Client One');
        $actor = $this->person('worker', 'a@example.com', 'Actor Worker');
        $target = $this->person('worker', 't@example.com', 'Target Worker');
        $this->completedJob($client, $actor);
        Sanctum::actingAs($actor);

        $before = $this->getJson("/api/workers/{$target->id}")->assertOk();
        $this->assertTrue($before->json('viewer.can_vouch'));
        $this->assertSame(3, $before->json('viewer.vouches_left'));
        $this->assertFalse($before->json('viewer.has_vouched'));

        $this->postJson("/api/workers/{$target->id}/vouch", ['relationship_note' => 'Great work'])->assertCreated();

        $after = $this->getJson("/api/workers/{$target->id}")->assertOk();
        $this->assertTrue($after->json('viewer.has_vouched'));
        $this->assertFalse($after->json('viewer.can_vouch'));
        $this->assertSame(1, $after->json('worker.vouch_count'));
        $this->assertCount(1, $after->json('vouchers'));
    }

    public function test_a_worker_with_no_finished_job_is_told_why_they_cannot_vouch(): void
    {
        $actor = $this->person('worker', 'a@example.com', 'Actor Worker');
        $target = $this->person('worker', 't@example.com', 'Target Worker');
        Sanctum::actingAs($actor);

        $viewer = $this->getJson("/api/workers/{$target->id}")->assertOk()->json('viewer');

        $this->assertFalse($viewer['can_vouch']);
        $this->assertStringContainsString('Complete at least one job', $viewer['reason']);
    }

    public function test_a_client_is_pointed_to_bookings_only_after_a_finished_job(): void
    {
        $client = $this->person('client', 'c@example.com', 'Client One');
        $worked = $this->person('worker', 'w1@example.com', 'Worked With');
        $stranger = $this->person('worker', 'w2@example.com', 'Stranger');
        $this->completedJob($client, $worked);
        Sanctum::actingAs($client);

        $with = $this->getJson("/api/workers/{$worked->id}")->json('viewer');
        $without = $this->getJson("/api/workers/{$stranger->id}")->json('viewer');

        $this->assertFalse($with['can_vouch']);
        $this->assertTrue($with['via_bookings']);
        $this->assertFalse($without['via_bookings']);
        $this->assertNotNull($without['reason']);
    }

    public function test_a_community_figure_can_vouch_without_finishing_a_job(): void
    {
        $figure = $this->person('client', 'chair@example.com', 'Mzee Chair');
        $figure->is_community_figure = true;
        $figure->save();
        $target = $this->person('worker', 't@example.com', 'Target Worker');
        Sanctum::actingAs($figure);

        $viewer = $this->getJson("/api/workers/{$target->id}")->assertOk()->json('viewer');

        $this->assertTrue($viewer['can_vouch']);
        $this->assertSame(10, $viewer['vouches_left']);
    }

    public function test_a_worker_viewing_their_own_profile_cannot_vouch(): void
    {
        $worker = $this->person('worker', 'w@example.com', 'Wanjiru Kamau');
        Sanctum::actingAs($worker);

        $viewer = $this->getJson("/api/workers/{$worker->id}")->assertOk()->json('viewer');

        $this->assertTrue($viewer['is_self']);
        $this->assertFalse($viewer['can_vouch']);
    }
}
