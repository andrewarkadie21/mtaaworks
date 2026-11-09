<?php

namespace Tests\Feature;

use App\Mail\LoginCodeMail;
use App\Models\LoginCode;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TwoFactorTest extends TestCase
{
    use RefreshDatabase;

    /** Log in with the right password and return [challenge, plain code]. */
    private function startLogin(User $user): array
    {
        Mail::fake();

        $response = $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('status', 'two_factor_required')
            ->assertJsonMissingPath('token');

        $code = null;
        Mail::assertSent(LoginCodeMail::class, function ($mail) use ($user, &$code) {
            $code = $mail->code;

            return $mail->hasTo($user->email);
        });

        return [$response->json('challenge'), $code];
    }

    public function test_normal_users_log_in_without_a_code(): void
    {
        Mail::fake();
        $user = User::factory()->create(['role' => 'client', 'has_password' => true]);

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()
            ->assertJsonStructure(['token', 'user']);

        Mail::assertNothingSent();
    }

    public function test_admins_always_need_a_code(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $this->startLogin($admin);
        $this->assertDatabaseCount('login_codes', 1);
    }

    public function test_correct_code_gives_a_token(): void
    {
        $user = User::factory()->create(['role' => 'client', 'two_factor_enabled' => true]);
        [$challenge, $code] = $this->startLogin($user);

        $this->postJson('/api/login/verify', ['challenge' => $challenge, 'code' => $code])
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonStructure(['token']);

        $this->assertDatabaseCount('login_codes', 0);
    }

    public function test_wrong_code_is_refused_and_counts_tries(): void
    {
        $user = User::factory()->create(['role' => 'client', 'two_factor_enabled' => true]);
        [$challenge, $code] = $this->startLogin($user);
        $wrong = $code === '000000' ? '111111' : '000000';

        $this->postJson('/api/login/verify', ['challenge' => $challenge, 'code' => $wrong])
            ->assertStatus(422)
            ->assertJsonValidationErrors('code');

        $this->assertSame(1, LoginCode::first()->attempts);
    }

    public function test_five_wrong_codes_burn_the_challenge(): void
    {
        $user = User::factory()->create(['role' => 'client', 'two_factor_enabled' => true]);
        [$challenge, $code] = $this->startLogin($user);
        $wrong = $code === '000000' ? '111111' : '000000';

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login/verify', ['challenge' => $challenge, 'code' => $wrong])->assertStatus(422);
        }

        // even the right code no longer works
        $this->postJson('/api/login/verify', ['challenge' => $challenge, 'code' => $code])->assertStatus(422);
        $this->assertDatabaseCount('login_codes', 0);
    }

    public function test_expired_code_is_refused(): void
    {
        $user = User::factory()->create(['role' => 'client', 'two_factor_enabled' => true]);
        [$challenge, $code] = $this->startLogin($user);

        $this->travel(11)->minutes();

        $this->postJson('/api/login/verify', ['challenge' => $challenge, 'code' => $code])
            ->assertStatus(422)
            ->assertJsonValidationErrors('code');
    }

    public function test_wrong_password_never_sends_a_code(): void
    {
        Mail::fake();
        $admin = User::factory()->create(['role' => 'admin']);

        $this->postJson('/api/login', ['email' => $admin->email, 'password' => 'nope-nope'])->assertStatus(422);

        Mail::assertNothingSent();
    }

    public function test_suspended_admin_is_stopped_before_a_code(): void
    {
        Mail::fake();
        $admin = User::factory()->create(['role' => 'admin', 'suspended_at' => now()]);

        $this->postJson('/api/login', ['email' => $admin->email, 'password' => 'password'])->assertStatus(422);

        Mail::assertNothingSent();
    }

    public function test_resend_is_throttled_then_allowed(): void
    {
        $user = User::factory()->create(['role' => 'client', 'two_factor_enabled' => true]);
        [$challenge] = $this->startLogin($user);

        $this->postJson('/api/login/resend', ['challenge' => $challenge])->assertStatus(429);

        $this->travel(61)->seconds();

        $this->postJson('/api/login/resend', ['challenge' => $challenge])->assertOk();
        Mail::assertSent(LoginCodeMail::class, 2);
    }

    public function test_mail_failure_does_not_log_anyone_in(): void
    {
        $user = User::factory()->create(['role' => 'client', 'two_factor_enabled' => true]);
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('smtp down'));

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertStatus(503)
            ->assertJsonMissingPath('token');

        $this->assertDatabaseCount('login_codes', 0);
    }

    public function test_user_can_turn_two_factor_on_and_off_with_password(): void
    {
        $user = User::factory()->create(['role' => 'client', 'has_password' => true]);
        Sanctum::actingAs($user);

        $this->postJson('/api/profile/two-factor', ['enabled' => true, 'password' => 'wrong'])
            ->assertStatus(422)->assertJsonValidationErrors('password');

        $this->postJson('/api/profile/two-factor', ['enabled' => true, 'password' => 'password'])
            ->assertOk()->assertJsonPath('two_factor_enabled', 1);

        $this->postJson('/api/profile/two-factor', ['enabled' => false, 'password' => 'password'])
            ->assertOk()->assertJsonPath('two_factor_enabled', 0);
    }

    public function test_admins_cannot_turn_it_off(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        $this->postJson('/api/profile/two-factor', ['enabled' => false, 'password' => 'password'])->assertStatus(422);
    }

    public function test_google_only_accounts_must_set_a_password_first(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'client', 'has_password' => false]));

        $this->postJson('/api/profile/two-factor', ['enabled' => true])->assertStatus(422);
    }
}
