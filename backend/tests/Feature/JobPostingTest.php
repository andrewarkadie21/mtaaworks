<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JobPostingTest extends TestCase
{
    use RefreshDatabase;

    private array $payload = [
        'title' => 'Leaking kitchen sink',
        'description' => 'The sink under my kitchen counter has been leaking for two days.',
        'language' => 'en',
        'location' => 'Kayole',
        'budget' => 1500,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Http::fake(['*' => Http::response(['matches' => []], 200)]);
    }

    public function test_a_client_can_post_a_job(): void
    {
        $client = User::factory()->create(['role' => 'client']);
        Sanctum::actingAs($client);

        $this->postJson('/api/jobs', $this->payload)
            ->assertStatus(201)
            ->assertJsonFragment(['title' => 'Leaking kitchen sink']);

        $this->assertDatabaseHas('job_postings', [
            'client_id' => $client->id,
            'status' => 'open',
        ]);
    }

    public function test_a_worker_cannot_post_a_job(): void
    {
        $worker = User::factory()->create(['role' => 'worker']);
        Sanctum::actingAs($worker);

        $this->postJson('/api/jobs', $this->payload)->assertStatus(403);
    }

    public function test_a_guest_cannot_post_a_job(): void
    {
        $this->postJson('/api/jobs', $this->payload)->assertStatus(401);
    }

    public function test_job_requires_a_title(): void
    {
        $client = User::factory()->create(['role' => 'client']);
        Sanctum::actingAs($client);

        $this->postJson('/api/jobs', array_merge($this->payload, ['title' => '']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title']);
    }

    public function test_job_rejects_an_unsupported_language(): void
    {
        $client = User::factory()->create(['role' => 'client']);
        Sanctum::actingAs($client);

        $this->postJson('/api/jobs', array_merge($this->payload, ['language' => 'fr']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['language']);
    }
}
