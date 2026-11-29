<?php

namespace Tests\Feature;

use App\Models\JobPosting;
use App\Models\User;
use App\Models\WorkerProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JobMatchingTest extends TestCase
{
    use RefreshDatabase;

    private function makeJob(User $client): JobPosting
    {
        return JobPosting::create([
            'client_id' => $client->id,
            'title' => 'Blocked toilet',
            'description' => 'Choo imeziba na maji hayashuki.',
            'language' => 'sw',
        ]);
    }

    public function test_matches_returns_ranked_categories_with_workers(): void
    {
        Http::fake(['*' => Http::response(['matches' => [
            ['category' => 'Plumbing', 'score' => 0.91],
            ['category' => 'Electrical Work', 'score' => 0.72],
            ['category' => 'Painting', 'score' => 0.55],
            ['category' => 'Tailoring', 'score' => 0.10],
        ]], 200)]);

        $client = User::factory()->create(['role' => 'client']);
        $workerUser = User::factory()->create(['role' => 'worker', 'name' => 'Fundi Test']);
        WorkerProfile::create(['user_id' => $workerUser->id, 'skill_category' => 'Plumbing']);
        $job = $this->makeJob($client);

        Sanctum::actingAs($client);

        $this->getJson("/api/jobs/{$job->id}/matches")
            ->assertOk()
            ->assertJsonCount(3, 'matches')
            ->assertJsonPath('matches.0.category', 'Plumbing')
            ->assertJsonPath('matches.0.workers.0.name', 'Fundi Test');

        $this->assertDatabaseHas('job_postings', [
            'id' => $job->id,
            'skill_category' => 'Plumbing',
        ]);
    }

    public function test_another_client_cannot_see_the_matches(): void
    {
        Http::fake(['*' => Http::response(['matches' => []], 200)]);

        $owner = User::factory()->create(['role' => 'client']);
        $other = User::factory()->create(['role' => 'client']);
        $job = $this->makeJob($owner);

        Sanctum::actingAs($other);

        $this->getJson("/api/jobs/{$job->id}/matches")->assertStatus(403);
    }

    public function test_matches_is_empty_when_the_ml_service_is_down(): void
    {
        Http::fake(['*' => Http::response([], 500)]);

        $client = User::factory()->create(['role' => 'client']);
        $job = $this->makeJob($client);

        Sanctum::actingAs($client);

        $this->getJson("/api/jobs/{$job->id}/matches")
            ->assertOk()
            ->assertJsonCount(0, 'matches');
    }

    public function test_matches_are_refused_for_jobs_that_are_not_open(): void
    {
        Http::fake(['*' => Http::response(['matches' => [
            ['category' => 'Plumbing', 'score' => 0.91],
        ]], 200)]);

        $client = User::factory()->create(['role' => 'client']);
        $job = $this->makeJob($client);
        $job->forceFill(['status' => 'completed'])->save();

        Sanctum::actingAs($client);

        $this->getJson("/api/jobs/{$job->id}/matches")
            ->assertStatus(409)
            ->assertJsonPath('message', 'Matches are only available for open jobs.');

        Http::assertNothingSent();
    }
}
