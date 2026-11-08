<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\Review;
use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use App\Services\TrustScoreService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TrustEngineIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // phpunit.xml switches the engine off; these tests switch it on and fake the service.
        config(['services.ml.trust_enabled' => true]);
    }

    private function user(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role) . ' ' . $email,
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
        ]);
    }

    private function worker(string $email): User
    {
        $user = $this->user('worker', $email);
        WorkerProfile::create(['user_id' => $user->id, 'skill_category' => 'plumbing']);

        return $user;
    }

    private function scoreOf(User $user): float
    {
        return (float) WorkerProfile::where('user_id', $user->id)->value('trust_score');
    }

    public function test_engine_scores_are_stored_for_every_worker(): void
    {
        $first = $this->worker('w1@example.com');
        $second = $this->worker('w2@example.com');

        Http::fake(['*' => Http::response(['scores' => [
            ['worker_id' => $first->id, 'score' => 0.8123],
            ['worker_id' => $second->id, 'score' => 0.55],
        ]], 200)]);

        $returned = app(TrustScoreService::class)->recompute($first->id);

        $this->assertEqualsWithDelta(0.8123, $returned, 0.0001);
        $this->assertEqualsWithDelta(0.8123, $this->scoreOf($first), 0.0001);
        $this->assertEqualsWithDelta(0.55, $this->scoreOf($second), 0.0001);
    }

    public function test_formula_is_used_when_the_engine_is_down(): void
    {
        $worker = $this->worker('w1@example.com');
        $client = $this->user('client', 'c@example.com');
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
        Review::create([
            'booking_id' => $booking->id,
            'reviewer_id' => $client->id,
            'reviewed_user_id' => $worker->id,
            'rating' => 5,
        ]);

        Http::fake(['*' => Http::response([], 500)]);

        $returned = app(TrustScoreService::class)->recompute($worker->id);

        $this->assertEqualsWithDelta(0.575, $returned, 0.0001);
        $this->assertEqualsWithDelta(0.575, $this->scoreOf($worker), 0.0001);
    }

    public function test_community_figures_and_clients_get_different_pretrust_weights(): void
    {
        $target = $this->worker('w1@example.com');
        $figure = $this->user('client', 'chief@example.com');
        $figure->is_community_figure = true;
        $figure->save();
        $client = $this->user('client', 'c@example.com');

        Vouch::create(['voucher_id' => $figure->id, 'vouched_user_id' => $target->id]);
        Vouch::create(['voucher_id' => $client->id, 'vouched_user_id' => $target->id]);

        Http::fake(['*' => Http::response(['scores' => [['worker_id' => $target->id, 'score' => 0.7]]], 200)]);

        app(TrustScoreService::class)->recompute($target->id);

        Http::assertSent(function ($request) use ($figure, $client) {
            $pretrust = (array) ($request->data()['pretrust'] ?? []);

            return isset($pretrust[$figure->id], $pretrust[$client->id])
                && abs($pretrust[$figure->id] - 1.0) < 0.0001
                && abs($pretrust[$client->id] - 0.25) < 0.0001;
        });
    }

    public function test_empty_pretrust_is_sent_as_an_object(): void
    {
        $worker = $this->worker('w1@example.com');

        Http::fake(['*' => Http::response(['scores' => [['worker_id' => $worker->id, 'score' => 0.5]]], 200)]);

        app(TrustScoreService::class)->recompute($worker->id);

        Http::assertSent(fn ($request) => str_contains($request->body(), '"pretrust":{}'));
    }
}