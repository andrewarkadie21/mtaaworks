<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class MakeAdmin extends Command
{
    protected $signature = 'mtaaworks:make-admin {email} {--name=Administrator} {--password=}';

    protected $description = 'Create an administrator account, or promote an existing user to administrator';

    public function handle(): int
    {
        $email = $this->argument('email');
        $user = User::where('email', $email)->first();

        if ($user) {
            if ($user->workerProfile()->exists()) {
                $this->error('That account is a worker. Use a separate account for the administrator.');

                return self::FAILURE;
            }

            $user->role = 'admin';
            $user->save();
            $this->info("{$email} is now an administrator.");

            return self::SUCCESS;
        }

        $password = $this->option('password') ?: $this->secret('Password for the new administrator (at least 8 characters)');

        if (strlen((string) $password) < 8) {
            $this->error('The password must be at least 8 characters.');

            return self::FAILURE;
        }

        User::create([
            'name' => $this->option('name'),
            'email' => $email,
            'password' => $password,
            'role' => 'admin',
        ]);

        $this->info("Administrator {$email} created.");

        return self::SUCCESS;
    }
}