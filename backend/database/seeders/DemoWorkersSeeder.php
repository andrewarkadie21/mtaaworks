<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Vouch;
use App\Models\WorkerProfile;
use App\Services\TrustScoreService;
use Illuminate\Database\Seeder;

/**
 * Demo accounts spread over Nairobi, for trying out location-aware matching.
 *
 * Vouches are real rows in the vouches table, and the trust scores and vouch counts
 * are worked out by the app's own trust engine, not typed in by hand.
 * Safe to run more than once: accounts are found by email and the demo vouches are rebuilt.
 *
 * Run:     php artisan db:seed --class=DemoWorkersSeeder
 * Log in:  any email below, password  Password123!
 * Remove:  php artisan tinker --execute="App\Models\User::where('email','like','%@demo.mtaaworks.test')->delete();"
 */
class DemoWorkersSeeder extends Seeder
{
    private const PASSWORD = 'Password123!';

    public function run(): void
    {
        // [name, email prefix, skill, area, vouches received, bio]
        $workers = [
            ['Joseph Mwangi', 'joseph.mwangi', 'Plumbing', 'Roysambu', 2, 'Fixes leaking taps, blocked sinks and toilets.'],
            ['Peter Otieno', 'peter.otieno', 'Plumbing', 'Westlands', 8, 'Ten years of plumbing for homes and offices.'],
            ['Grace Wanjiru', 'grace.wanjiru', 'Plumbing', 'Kasarani', 3, 'Drain unblocking and pipe repairs, same-day visits.'],
            ['Samuel Kamau', 'samuel.kamau', 'Plumbing', 'Kitengela', 9, 'Full bathroom fitting and water tank installs.'],
            ['Daniel Mutua', 'daniel.mutua', 'Plumbing', 'Embakasi', 5, 'Plumber for estates around Embakasi and Donholm.'],
            ['Hassan Ali', 'hassan.ali', 'Plumbing', 'Eastleigh', 1, 'New to the platform, quick and affordable.'],
            ['Mercy Achieng', 'mercy.achieng', 'Plumbing', null, 4, 'Plumber (area not set yet).'],

            ['Brian Kiptoo', 'brian.kiptoo', 'Electrical Work', 'Kasarani', 4, 'Wiring, sockets and lighting.'],
            ['Faith Njeri', 'faith.njeri', 'Electrical Work', 'Kilimani', 7, 'Certified electrician, fault finding.'],
            ['Kevin Odhiambo', 'kevin.odhiambo', 'Electrical Work', 'Rongai', 2, 'House wiring and token meter fixes.'],

            ['Lucy Wambui', 'lucy.wambui', 'Painting', 'Roysambu', 3, 'Interior and exterior painting.'],
            ['Moses Kariuki', 'moses.kariuki', 'Painting', 'Karen', 6, 'Painting, plastering and finishing.'],
        ];

        $workerUsers = [];

        foreach ($workers as [$name, $prefix, $skill, $area, , $bio]) {
            $user = $this->account($name, $prefix.'@demo.mtaaworks.test', 'worker');

            $profile = WorkerProfile::firstOrNew(['user_id' => $user->id]);
            $profile->skill_category = $skill;
            $profile->forceFill(['location' => $area, 'bio' => $bio, 'is_available' => true])->save();

            $workerUsers[] = $user;
        }

        $clients = [
            $this->account('Demo Client Kasarani', 'client.kasarani@demo.mtaaworks.test', 'client'),
            $this->account('Demo Client Karen', 'client.karen@demo.mtaaworks.test', 'client'),
        ];

        $this->vouch($workers, $workerUsers, [...$workerUsers, ...$clients]);

        // The same recalculation the app runs after a vouch, review or admin action.
        app(TrustScoreService::class)->refreshAll();

        // Keep the stored count equal to the real number of vouch rows.
        foreach ($workerUsers as $user) {
            WorkerProfile::where('user_id', $user->id)->update([
                'vouch_count' => Vouch::where('vouched_user_id', $user->id)->count(),
            ]);
        }
    }

    /**
     * Give each worker the number of vouches listed for them, from other demo accounts.
     * The choice of vouchers is fixed (rotated by position), so every run builds the same graph.
     */
    private function vouch(array $workers, array $workerUsers, array $pool): void
    {
        $demoIds = array_map(fn ($u) => $u->id, $pool);

        Vouch::whereIn('voucher_id', $demoIds)->whereIn('vouched_user_id', $demoIds)->delete();

        foreach ($workerUsers as $index => $target) {
            $wanted = $workers[$index][4];

            $candidates = array_values(array_filter($pool, fn ($u) => $u->id !== $target->id));
            $rotation = ($index * 3) % count($candidates);
            $candidates = array_merge(array_slice($candidates, $rotation), array_slice($candidates, 0, $rotation));

            foreach (array_slice($candidates, 0, $wanted) as $n => $voucher) {
                $vouch = Vouch::create([
                    'voucher_id' => $voucher->id,
                    'vouched_user_id' => $target->id,
                    'relationship_note' => 'Demo data',
                ]);
                $vouch->forceFill(['created_at' => now()->subDays(1 + ($n % 20))])->save();
            }
        }
    }

    private function account(string $name, string $email, string $role): User
    {
        $user = User::firstOrNew(['email' => $email]);

        if (! $user->exists) {
            $user->fill([
                'name' => $name,
                'email' => $email,
                'password' => self::PASSWORD,
                'role' => $role,
                'preferred_language' => 'en',
            ]);
        }

        $user->email_verified_at = now();
        $user->save();

        return $user;
    }
}
