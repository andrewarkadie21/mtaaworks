<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\WorkerProfile;
use Illuminate\Database\Seeder;

/**
 * Demo accounts spread over Nairobi, for trying out location-aware matching.
 * Safe to run more than once: accounts are found by email and updated.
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
        // [name, email prefix, skill, area, trust score, vouches, bio]
        $workers = [
            ['Joseph Mwangi', 'joseph.mwangi', 'Plumbing', 'Roysambu', 0.55, 2, 'Fixes leaking taps, blocked sinks and toilets.'],
            ['Peter Otieno', 'peter.otieno', 'Plumbing', 'Westlands', 0.85, 9, 'Ten years of plumbing for homes and offices.'],
            ['Grace Wanjiru', 'grace.wanjiru', 'Plumbing', 'Kasarani', 0.62, 3, 'Drain unblocking and pipe repairs, same-day visits.'],
            ['Samuel Kamau', 'samuel.kamau', 'Plumbing', 'Kitengela', 0.90, 12, 'Full bathroom fitting and water tank installs.'],
            ['Daniel Mutua', 'daniel.mutua', 'Plumbing', 'Embakasi', 0.70, 5, 'Plumber for estates around Embakasi and Donholm.'],
            ['Hassan Ali', 'hassan.ali', 'Plumbing', 'Eastleigh', 0.40, 1, 'New to the platform, quick and affordable.'],
            ['Mercy Achieng', 'mercy.achieng', 'Plumbing', null, 0.60, 4, 'Plumber (area not set yet).'],

            ['Brian Kiptoo', 'brian.kiptoo', 'Electrical Work', 'Kasarani', 0.66, 4, 'Wiring, sockets and lighting.'],
            ['Faith Njeri', 'faith.njeri', 'Electrical Work', 'Kilimani', 0.78, 7, 'Certified electrician, fault finding.'],
            ['Kevin Odhiambo', 'kevin.odhiambo', 'Electrical Work', 'Rongai', 0.58, 2, 'House wiring and token meter fixes.'],

            ['Lucy Wambui', 'lucy.wambui', 'Painting', 'Roysambu', 0.64, 3, 'Interior and exterior painting.'],
            ['Moses Kariuki', 'moses.kariuki', 'Painting', 'Karen', 0.81, 8, 'Painting, plastering and finishing.'],
        ];

        foreach ($workers as [$name, $prefix, $skill, $area, $trust, $vouches, $bio]) {
            $user = $this->account($name, $prefix.'@demo.mtaaworks.test', 'worker');

            $profile = WorkerProfile::firstOrNew(['user_id' => $user->id]);
            $profile->skill_category = $skill;
            $profile->forceFill([
                'location' => $area,
                'trust_score' => $trust,
                'vouch_count' => $vouches,
                'bio' => $bio,
                'is_available' => true,
            ])->save();
        }

        $this->account('Demo Client Kasarani', 'client.kasarani@demo.mtaaworks.test', 'client');
        $this->account('Demo Client Karen', 'client.karen@demo.mtaaworks.test', 'client');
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
