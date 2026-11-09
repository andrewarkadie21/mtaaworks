<?php

namespace Tests\Feature;

use App\Models\JobPosting;
use App\Models\User;
use App\Models\WorkerProfile;
use App\Services\LocationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LocationRankingTest extends TestCase
{
    use RefreshDatabase;

    private function plumber(string $name, float $trust, ?string $location): WorkerProfile
    {
        $user = User::factory()->create(['role' => 'worker', 'name' => $name]);
        $profile = new WorkerProfile(['user_id' => $user->id, 'skill_category' => 'Plumbing']);
        $profile->forceFill(['trust_score' => $trust, 'location' => $location])->save();

        return $profile;
    }

    private function jobIn(?string $location): array
    {
        Http::fake(['*' => Http::response(['matches' => [
            ['category' => 'Plumbing', 'score' => 0.91],
            ['category' => 'Electrical Work', 'score' => 0.72],
            ['category' => 'Painting', 'score' => 0.55],
        ]], 200)]);

        $client = User::factory()->create(['role' => 'client']);
        $job = JobPosting::create([
            'client_id' => $client->id,
            'title' => 'Blocked toilet',
            'description' => 'Choo imeziba.',
            'language' => 'sw',
            'location' => $location,
        ]);
        Sanctum::actingAs($client);

        return [$client, $job];
    }

    private function names(array $json): array
    {
        return array_column($json['matches'][0]['workers'], 'name');
    }

    public function test_distance_between_known_areas(): void
    {
        $loc = app(LocationService::class);

        $near = $loc->distanceKm('Kasarani', 'Roysambu');
        $this->assertGreaterThan(0.5, $near);
        $this->assertLessThan(3, $near);
        $this->assertGreaterThan(25, $loc->distanceKm('Kasarani', 'Kitengela'));
        $this->assertEqualsWithDelta($near, $loc->distanceKm('kasarani', 'ROYSAMBU estate'), 0.001);
        $this->assertNull($loc->distanceKm('Kasarani', 'Narnia'));
        $this->assertNull($loc->distanceKm(null, 'Kasarani'));
    }

    public function test_a_nearby_second_best_worker_can_outrank_a_distant_best_one(): void
    {
        $this->plumber('Far Fundi', 0.85, 'Westlands');   // higher trust, about 11 km away
        $this->plumber('Near Fundi', 0.55, 'Roysambu');   // lower trust, about 1 km away
        [, $job] = $this->jobIn('Kasarani');

        $best = $this->getJson("/api/jobs/{$job->id}/matches")->assertOk()->json();
        $this->assertSame(['Near Fundi', 'Far Fundi'], $this->names($best));
        $this->assertTrue($best['job_location_known']);
        $this->assertNotNull($best['matches'][0]['workers'][0]['distance_km']);

        $closest = $this->getJson("/api/jobs/{$job->id}/matches?sort=closest")->json();
        $this->assertSame(['Near Fundi', 'Far Fundi'], $this->names($closest));

        $top = $this->getJson("/api/jobs/{$job->id}/matches?sort=top")->json();
        $this->assertSame(['Far Fundi', 'Near Fundi'], $this->names($top));
    }

    public function test_workers_beyond_the_radius_are_left_out_when_someone_is_closer(): void
    {
        $this->plumber('Kitengela Fundi', 1.0, 'Kitengela');
        $this->plumber('Roysambu Fundi', 0.3, 'Roysambu');
        [, $job] = $this->jobIn('Kasarani');

        $this->assertSame(['Roysambu Fundi'], $this->names($this->getJson("/api/jobs/{$job->id}/matches")->json()));
    }

    public function test_far_workers_are_still_shown_when_nobody_is_close(): void
    {
        $this->plumber('Kitengela Fundi', 0.8, 'Kitengela');
        [, $job] = $this->jobIn('Kasarani');

        $this->assertSame(['Kitengela Fundi'], $this->names($this->getJson("/api/jobs/{$job->id}/matches")->json()));
    }

    public function test_without_a_job_area_workers_are_ranked_by_trust(): void
    {
        $this->plumber('Low Trust', 0.4, 'Roysambu');
        $this->plumber('High Trust', 0.9, 'Kitengela');
        [, $job] = $this->jobIn(null);

        $json = $this->getJson("/api/jobs/{$job->id}/matches")->json();
        $this->assertSame(['High Trust', 'Low Trust'], $this->names($json));
        $this->assertFalse($json['job_location_known']);
        $this->assertNull($json['matches'][0]['workers'][0]['distance_km']);
    }

    public function test_a_worker_with_no_area_ranks_below_an_equal_nearby_worker(): void
    {
        $this->plumber('No Area', 0.6, null);
        $this->plumber('Nearby', 0.6, 'Roysambu');
        [, $job] = $this->jobIn('Kasarani');

        $this->assertSame(['Nearby', 'No Area'], $this->names($this->getJson("/api/jobs/{$job->id}/matches")->json()));
    }

    public function test_the_area_list_is_available_to_logged_in_users(): void
    {
        $this->getJson('/api/areas')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create());

        $areas = $this->getJson('/api/areas')->assertOk()->json('areas');

        $this->assertContains('Kasarani', $areas);
        $this->assertContains('Roysambu', $areas);
    }
}
