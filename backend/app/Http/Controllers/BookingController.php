<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\JobPosting;
use App\Models\Review;
use App\Models\User;
use App\Models\Vouch;
use App\Services\NotificationService;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BookingController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $query = Booking::with(['job.client:id,name', 'worker.workerProfile', 'review'])->latest();

        if ($user->role === 'worker') {
            $query->where('worker_id', $user->id);
        } else {
            $query->whereHas('job', fn ($q) => $q->where('client_id', $user->id));
        }

        $vouched = Vouch::where('voucher_id', $user->id)->pluck('vouched_user_id')->all();

        return response()->json(
            $query->get()->map(fn ($booking) => $this->present($booking, $vouched))->values()
        );
    }

    public function store(Request $request, JobPosting $job)
    {
        abort_unless($job->client_id === $request->user()->id, 403);
        abort_unless($job->status === 'open', 422, 'This job is no longer open.');

        $data = $request->validate([
            'worker_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        $worker = User::with('workerProfile')->find($data['worker_id']);

        abort_unless($worker->role === 'worker' && $worker->workerProfile, 422, 'That user is not a worker.');
        abort_unless($worker->workerProfile->is_available, 422, 'This worker is not available right now.');
        abort_if($worker->suspended_at !== null, 422, 'This worker is not available right now.');

        $hasActive = $job->bookings()->whereIn('status', ['pending', 'confirmed'])->exists();
        abort_if($hasActive, 422, 'This job already has an active request. Cancel it first to ask someone else.');

        $booking = Booking::create([
            'job_posting_id' => $job->id,
            'worker_id' => $worker->id,
            'trust_score_at_booking' => $worker->workerProfile->trust_score,
            'status' => 'pending',
        ]);

        NotificationService::send(
            $worker->id,
            'request',
            "{$request->user()->name} wants you for \"{$job->title}\".",
            '/dashboard/bookings'
        );

        return $this->respond($request, $booking, 201);
    }

    public function accept(Request $request, Booking $booking)
    {
        abort_unless($booking->worker_id === $request->user()->id, 403);
        abort_unless($booking->status === 'pending', 422, 'This request can no longer be accepted.');

        DB::transaction(function () use ($booking) {
            $booking->status = 'confirmed';
            $booking->save();

            $job = $booking->job;
            $job->status = 'booked';
            $job->save();
        });

        NotificationService::send(
            $booking->job->client_id,
            'accepted',
            "{$request->user()->name} accepted \"{$booking->job->title}\".",
            '/dashboard/bookings'
        );

        return $this->respond($request, $booking);
    }

    public function decline(Request $request, Booking $booking)
    {
        abort_unless($booking->worker_id === $request->user()->id, 403);
        abort_unless($booking->status === 'pending', 422, 'This request can no longer be declined.');

        $booking->status = 'cancelled';
        $booking->save();

        NotificationService::send(
            $booking->job->client_id,
            'declined',
            "{$request->user()->name} could not take \"{$booking->job->title}\". You can ask someone else.",
            "/jobs/{$booking->job_posting_id}/matches"
        );

        return $this->respond($request, $booking);
    }

    public function cancel(Request $request, Booking $booking)
    {
        $this->ownedByClient($request, $booking);
        abort_unless(in_array($booking->status, ['pending', 'confirmed'], true), 422, 'This booking can no longer be cancelled.');

        DB::transaction(function () use ($booking) {
            $booking->status = 'cancelled';
            $booking->save();

            $job = $booking->job;
            if ($job->status === 'booked') {
                $job->status = 'open';
                $job->save();
            }
        });

        NotificationService::send(
            $booking->worker_id,
            'cancelled',
            "{$request->user()->name} cancelled \"{$booking->job->title}\".",
            '/dashboard/bookings'
        );

        return $this->respond($request, $booking);
    }

    public function complete(Request $request, Booking $booking)
    {
        abort_unless($booking->worker_id === $request->user()->id, 403);
        abort_unless($booking->status === 'confirmed', 422, 'Only an accepted job can be marked completed.');

        DB::transaction(function () use ($booking) {
            $booking->status = 'completed';
            $booking->completed_at = now();
            $booking->save();

            $job = $booking->job;
            $job->status = 'completed';
            $job->save();
        });

        NotificationService::send(
            $booking->job->client_id,
            'completed',
            "{$request->user()->name} marked \"{$booking->job->title}\" as done. Please rate and vouch.",
            '/dashboard/bookings'
        );

        return $this->respond($request, $booking);
    }

    public function review(Request $request, Booking $booking)
    {
        $this->ownedByClient($request, $booking);
        abort_unless($booking->status === 'completed', 422, 'You can only rate a completed job.');
        abort_if($booking->review()->exists(), 422, 'You have already rated this job.');

        $data = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        Review::create([
            'booking_id' => $booking->id,
            'reviewer_id' => $request->user()->id,
            'reviewed_user_id' => $booking->worker_id,
            'rating' => $data['rating'],
            'comment' => $data['comment'] ?? null,
        ]);

        app(TrustScoreService::class)->recompute($booking->worker_id);

        NotificationService::send(
            $booking->worker_id,
            'rated',
            "{$request->user()->name} rated you {$data['rating']} " . ((int) $data['rating'] === 1 ? 'star' : 'stars') . " for \"{$booking->job->title}\"."
                . NotificationService::trustSentence($booking->worker_id),
            "/dashboard/workers/{$booking->worker_id}"
        );

        return $this->respond($request, $booking, 201);
    }

    public function vouch(Request $request, Booking $booking)
    {
        $this->ownedByClient($request, $booking);
        abort_unless($booking->status === 'completed', 422, 'You can only vouch after a completed job.');

        $alreadyVouched = Vouch::where('voucher_id', $request->user()->id)
            ->where('vouched_user_id', $booking->worker_id)
            ->exists();
        abort_if($alreadyVouched, 422, 'You have already vouched for this worker.');

        $data = $request->validate([
            'relationship_note' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($request, $booking, $data) {
            Vouch::create([
                'voucher_id' => $request->user()->id,
                'vouched_user_id' => $booking->worker_id,
                'relationship_note' => $data['relationship_note'] ?? null,
            ]);

            app(TrustScoreService::class)->recompute($booking->worker_id);
        });

        NotificationService::send(
            $booking->worker_id,
            'vouch',
            "{$request->user()->name} vouched for you." . NotificationService::trustSentence($booking->worker_id),
            "/dashboard/workers/{$booking->worker_id}"
        );

        return $this->respond($request, $booking, 201);
    }

    private function ownedByClient(Request $request, Booking $booking): void
    {
        abort_unless($booking->job->client_id === $request->user()->id, 403);
    }

    private function respond(Request $request, Booking $booking, int $status = 200)
    {
        $booking->load(['job.client:id,name', 'worker.workerProfile', 'review']);

        $vouched = Vouch::where('voucher_id', $request->user()->id)
            ->pluck('vouched_user_id')
            ->all();

        return response()->json($this->present($booking, $vouched), $status);
    }

    private function present(Booking $booking, array $vouched): array
    {
        $profile = $booking->worker?->workerProfile;

        return [
            'id' => $booking->id,
            'status' => $booking->status,
            'created_at' => $booking->created_at,
            'completed_at' => $booking->completed_at,
            'job' => [
                'id' => $booking->job->id,
                'title' => $booking->job->title,
                'description' => $booking->job->description,
                'skill_category' => $booking->job->skill_category,
                'location' => $booking->job->location,
                'budget' => $booking->job->budget,
                'status' => $booking->job->status,
            ],
            'client' => [
                'id' => $booking->job->client?->id,
                'name' => $booking->job->client?->name,
            ],
            'worker' => [
                'id' => $booking->worker_id,
                'name' => $booking->worker?->name,
                'skill_category' => $profile?->skill_category,
                'location' => $profile?->location,
                'trust_score' => $profile?->trust_score,
                'vouch_count' => $profile?->vouch_count,
            ],
            'review' => $booking->review
                ? ['rating' => $booking->review->rating, 'comment' => $booking->review->comment]
                : null,
            'vouched' => in_array($booking->worker_id, $vouched, true),
        ];
    }
}