<?php

return [
    // Emailed login codes (two-step login).
    'code_ttl_minutes' => 10,
    'max_attempts' => 5,
    'resend_seconds' => 60,

    // Administrators always need the emailed code. Set SECURITY_ADMIN_2FA=false in .env
    // only as an emergency switch (for example if email sending is broken).
    'require_admin_two_factor' => env('SECURITY_ADMIN_2FA', true),

    // Minutes of inactivity before a session is ended. The React app enforces the same
    // numbers (see frontend/src/components/IdleGuard.jsx).
    'idle_minutes' => [
        'admin' => 15,
        'default' => 30,
    ],
];
