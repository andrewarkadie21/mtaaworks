<?php

namespace App\Services;

use App\Models\UserNotification;
use App\Models\WorkerProfile;

class NotificationService
{
    /**
     * Leave a notification for a person. $link is a page in the web app they
     * should land on when they open it.
     */
    public static function send(?int $userId, string $type, string $message, ?string $link = null): ?UserNotification
    {
        if (! $userId) {
            return null;
        }

        return UserNotification::create([
            'user_id' => $userId,
            'type' => $type,
            'message' => mb_substr($message, 0, 500),
            'link' => $link,
        ]);
    }

    /** " Your trust score is now 0.55." for messages sent to a worker after their score changes. */
    public static function trustSentence(int $workerId): string
    {
        $score = WorkerProfile::where('user_id', $workerId)->value('trust_score');

        return $score === null ? '' : ' Your trust score is now ' . number_format((float) $score, 2) . '.';
    }
}
