<?php

namespace App\Http\Controllers;

use App\Models\UserNotification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /** The person's latest notifications, newest first, with how many are unread. */
    public function index(Request $request)
    {
        $user = $request->user();

        $limit = max(1, min(50, (int) $request->query('limit', 30)));

        $query = UserNotification::where('user_id', $user->id)->latest('id');

        if ($request->boolean('unread')) {
            $query->whereNull('read_at');
        }

        return response()->json([
            'unread_count' => $this->unreadCount($user->id),
            'data' => $query->limit($limit)->get()->map(fn ($n) => $this->present($n))->values(),
        ]);
    }

    public function read(Request $request, UserNotification $notification)
    {
        abort_unless($notification->user_id === $request->user()->id, 403);

        if ($notification->read_at === null) {
            $notification->read_at = now();
            $notification->save();
        }

        return response()->json([
            'notification' => $this->present($notification),
            'unread_count' => $this->unreadCount($request->user()->id),
        ]);
    }

    public function readAll(Request $request)
    {
        UserNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['unread_count' => 0]);
    }

    private function unreadCount(int $userId): int
    {
        return UserNotification::where('user_id', $userId)->whereNull('read_at')->count();
    }

    private function present(UserNotification $notification): array
    {
        return [
            'id' => $notification->id,
            'type' => $notification->type,
            'message' => $notification->message,
            'link' => $notification->link,
            'read' => $notification->read_at !== null,
            'created_at' => $notification->created_at,
        ];
    }
}
