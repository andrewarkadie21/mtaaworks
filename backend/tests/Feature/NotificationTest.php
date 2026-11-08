<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\WorkerProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase;

    private function person(string $role, string $email, string $name): User
    {
        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
        ]);

        if ($role === 'worker') {
            WorkerProfile::create(['user_id' => $user->id, 'skill_category' => 'plumbing']);
        }

        return $user;
    }

    private function job(User $client, string $status = 'open'): JobPosting
    {
        $job = JobPosting::create([
            'client_id' => $client->id,
            'title' => 'Fix a tap',
            'description' => 'Leaking',
            'skill_category' => 'plumbing',
        ]);
        $job->status = $status;
        $job->save();

        return $job;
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

    private function latest(User $user): ?UserNotification
    {
        return UserNotification::where('user_id', $user->id)->latest('id')->first();
    }

    public function test_requesting_a_worker_notifies_the_worker(): void
    {
        $client = $this->person('client', 'c@example.com', 'Mama Njeri');
        $worker = $this->person('worker', 'w@example.com', 'Peter Mwangi');
        $job = $this->job($client);
        Sanctum::actingAs($client);

        $this->postJson("/api/jobs/{$job->id}/bookings", ['worker_id' => $worker->id])->assertCreated();

        $note = $this->latest($worker);
        $this->assertSame('request', $note->type);
        $this->assertStringContainsString('Mama Njeri', $note->message);
        $this->assertStringContainsString('Fix a tap', $note->message);
        $this->assertSame('/dashboard/bookings', $note->link);
        $this->assertNull($note->read_at);
        $this->assertNull($this->latest($client));
    }

    public function test_accepting_notifies_the_client(): void
    {
        $client = $this->person('client', 'c@example.com', 'Mama Njeri');
        $worker = $this->person('worker', 'w@example.com', 'Peter Mwangi');
        $booking = $this->booking($this->job($client), $worker, 'pending');
        Sanctum::actingAs($worker);

        $this->postJson("/api/bookings/{$booking->id}/accept")->assertOk();

        $note = $this->latest($client);
        $this->assertSame('accepted', $note->type);
        $this->assertStringContainsString('Peter Mwangi accepted', $note->message);
    }

    public function test_declining_notifies_the_client_and_points_back_to_the_matches(): void
    {
        $client = $this->person('client', 'c@example.com', 'Mama Njeri');
        $worker = $this->person('worker', 'w@example.com', 'Peter Mwangi');
        $job = $this->job($client);
        $booking = $this->booking($job, $worker, 'pending');
        Sanctum::actingAs($worker);

        $this->postJson("/api/bookings/{$booking->id}/decline")->assertOk();

        $note = $this->latest($client);
        $this->assertSame('declined', $note->type);
        $this->assertSame("/jobs/{$job->id}/matches", $note->link);
    }

    public function test_cancelling_notifies_the_worker(): void
    {
        $client = $this->person('client', 'c@example.com', 'Mama Njeri');
        $worker = $this->person('worker', 'w@example.com', 'Peter Mwangi');
        $booking = $this->booking($this->job($client, 'booked'), $worker, 'confirmed');
        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/cancel")->assertOk();

        $note = $this->latest($worker);
        $this->assertSame('cancelled', $note->type);
        $this->assertStringContainsString('Mama Njeri cancelled', $note->message);
    }

    public function test_completing_notifies_the_client_to_rate(): void
    {
        $client = $this->person('client', 'c@example.com', 'Mama Njeri');
        $worker = $this->person('worker', 'w@example.com', 'Peter Mwangi');
        $booking = $this->booking($this->job($client, 'booked'), $worker, 'confirmed');
        Sanctum::actingAs($worker);

        $this->postJson("/api/bookings/{$booking->id}/complete")->assertOk();

        $note = $this->latest($client);
        $this->assertSame('completed', $note->type);
        $this->assertStringContainsString('Please rate and vouch', $note->message);
    }

    public function test_rating_notifies_the_worker_with_the_new_score(): void
    {
        $client = $this->person('client', 'c@example.com', 'Mama Njeri');
        $worker = $this->person('worker', 'w@example.com', 'Peter Mwangi');
        $booking = $this->booking($this->job($client, 'completed'), $worker, 'completed');
        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])->assertCreated();

        $note = $this->latest($worker);
        $this->assertSame('rated', $note->type);
        $this->assertStringContainsString('rated you 5 stars', $note->message);
        $this->assertStringContainsString('Your trust score is now', $note->message);
        $this->assertSame("/dashboard/workers/{$worker->id}", $note->link);
    }

    public function test_a_client_vouch_notifies_the_worker(): void
    {
        $client = $this->person('client', 'c@example.com', 'Mama Njeri');
        $worker = $this->person('worker', 'w@example.com', 'Peter Mwangi');
        $booking = $this->booking($this->job($client, 'completed'), $worker, 'completed');
        Sanctum::actingAs($client);

        $this->postJson("/api/bookings/{$booking->id}/vouch", [])->assertCreated();

        $note = $this->latest($worker);
        $this->assertSame('vouch', $note->type);
        $this->assertStringContainsString('Mama Njeri vouched for you', $note->message);
    }

    public function test_a_worker_vouch_notifies_the_other_worker(): void
    {
        $client = $this->person('client', 'c@example.com', 'Mama Njeri');
        $actor = $this->person('worker', 'a@example.com', 'Grace Atieno');
        $target = $this->person('worker', 't@example.com', 'Peter Mwangi');
        $this->booking($this->job($client, 'completed'), $actor, 'completed');
        Sanctum::actingAs($actor);

        $this->postJson("/api/workers/{$target->id}/vouch", [])->assertCreated();

        $note = $this->latest($target);
        $this->assertSame('vouch', $note->type);
        $this->assertStringContainsString('Grace Atieno vouched for you', $note->message);
    }

    public function test_verifying_a_community_figure_notifies_them(): void
    {
        $admin = $this->person('admin', 'admin@example.com', 'Admin');
        $figure = $this->person('client', 'chair@example.com', 'Mzee Chair');
        Sanctum::actingAs($admin);

        $this->patchJson("/api/admin/users/{$figure->id}/community-figure", ['is_community_figure' => true])->assertOk();

        $this->assertSame('verified', $this->latest($figure)->type);

        $this->patchJson("/api/admin/users/{$figure->id}/community-figure", ['is_community_figure' => false])->assertOk();

        $this->assertSame(1, UserNotification::where('user_id', $figure->id)->count());
    }

    public function test_you_only_see_your_own_notifications_with_an_unread_count(): void
    {
        $me = $this->person('client', 'me@example.com', 'Me');
        $other = $this->person('client', 'other@example.com', 'Other');
        UserNotification::create(['user_id' => $me->id, 'type' => 'vouch', 'message' => 'First']);
        UserNotification::create(['user_id' => $me->id, 'type' => 'vouch', 'message' => 'Second', 'read_at' => now()]);
        UserNotification::create(['user_id' => $other->id, 'type' => 'vouch', 'message' => 'Not mine']);
        Sanctum::actingAs($me);

        $response = $this->getJson('/api/notifications')->assertOk();

        $this->assertSame(1, $response->json('unread_count'));
        $this->assertSame(['Second', 'First'], collect($response->json('data'))->pluck('message')->all());
        $this->assertTrue($response->json('data.0.read'));
        $this->assertFalse($response->json('data.1.read'));

        $unread = $this->getJson('/api/notifications?unread=1')->assertOk();
        $this->assertSame(['First'], collect($unread->json('data'))->pluck('message')->all());
    }

    public function test_a_notification_can_be_marked_read(): void
    {
        $me = $this->person('client', 'me@example.com', 'Me');
        $note = UserNotification::create(['user_id' => $me->id, 'type' => 'vouch', 'message' => 'Hello']);
        Sanctum::actingAs($me);

        $response = $this->postJson("/api/notifications/{$note->id}/read")->assertOk();

        $this->assertTrue($response->json('notification.read'));
        $this->assertSame(0, $response->json('unread_count'));
        $this->assertNotNull($note->fresh()->read_at);
    }

    public function test_you_cannot_read_someone_elses_notification(): void
    {
        $me = $this->person('client', 'me@example.com', 'Me');
        $other = $this->person('client', 'other@example.com', 'Other');
        $note = UserNotification::create(['user_id' => $other->id, 'type' => 'vouch', 'message' => 'Private']);
        Sanctum::actingAs($me);

        $this->postJson("/api/notifications/{$note->id}/read")->assertForbidden();

        $this->assertNull($note->fresh()->read_at);
    }

    public function test_mark_all_read_only_touches_your_own(): void
    {
        $me = $this->person('client', 'me@example.com', 'Me');
        $other = $this->person('client', 'other@example.com', 'Other');
        UserNotification::create(['user_id' => $me->id, 'type' => 'vouch', 'message' => 'A']);
        UserNotification::create(['user_id' => $me->id, 'type' => 'vouch', 'message' => 'B']);
        $theirs = UserNotification::create(['user_id' => $other->id, 'type' => 'vouch', 'message' => 'C']);
        Sanctum::actingAs($me);

        $this->postJson('/api/notifications/read-all')->assertOk()->assertJsonPath('unread_count', 0);

        $this->assertSame(0, UserNotification::where('user_id', $me->id)->whereNull('read_at')->count());
        $this->assertNull($theirs->fresh()->read_at);
    }

    public function test_login_is_required(): void
    {
        $this->getJson('/api/notifications')->assertUnauthorized();
        $this->postJson('/api/notifications/read-all')->assertUnauthorized();
    }
}
