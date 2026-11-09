<?php

use App\Http\Controllers\AdminAnalyticsController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AreaController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\GoogleAuthController;
use App\Http\Controllers\JobPostingController;
use App\Http\Controllers\PasswordController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\VouchController;
use App\Http\Controllers\TwoFactorController;
use App\Http\Controllers\WorkerController;
use App\Http\Middleware\EnforceIdleTimeout;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/auth/google', [GoogleAuthController::class, 'handle']);
Route::post('/login/verify', [TwoFactorController::class, 'verify'])->middleware('throttle:10,1');
Route::post('/login/resend', [TwoFactorController::class, 'resend'])->middleware('throttle:6,1');

Route::middleware(['auth:sanctum', EnforceIdleTimeout::class])->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::patch('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'password']);
    Route::post('/profile/password/set', [PasswordController::class, 'set']);
    Route::post('/profile/two-factor', [TwoFactorController::class, 'toggle']);

    Route::get('/areas', [AreaController::class, 'index']);
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'read']);

    Route::get('/workers/top', [WorkerController::class, 'top']);
    Route::get('/workers', [WorkerController::class, 'index']);
    Route::get('/workers/{user}', [WorkerController::class, 'show']);
    Route::post('/workers/{user}/vouch', [VouchController::class, 'store']);

    Route::get('/admin/stats', [AdminController::class, 'stats']);
    Route::get('/admin/analytics', [AdminAnalyticsController::class, 'dashboard']);
    Route::get('/admin/insights', [AdminAnalyticsController::class, 'insights']);
    Route::get('/admin/users', [AdminController::class, 'users']);
    Route::patch('/admin/users/{user}/suspend', [AdminController::class, 'suspend']);
    Route::patch('/admin/users/{user}/community-figure', [AdminController::class, 'communityFigure']);
    Route::get('/admin/vouches', [AdminController::class, 'vouches']);

    Route::get('/jobs', [JobPostingController::class, 'index']);
    Route::get('/jobs/mine', [JobPostingController::class, 'mine']);
    Route::get('/jobs/{job}/matches', [JobPostingController::class, 'matches']);
    Route::post('/jobs/{job}/bookings', [BookingController::class, 'store']);
    Route::get('/jobs/{job}', [JobPostingController::class, 'show']);
    Route::post('/jobs', [JobPostingController::class, 'store']);

    Route::get('/bookings', [BookingController::class, 'index']);
    Route::post('/bookings/{booking}/accept', [BookingController::class, 'accept']);
    Route::post('/bookings/{booking}/decline', [BookingController::class, 'decline']);
    Route::post('/bookings/{booking}/cancel', [BookingController::class, 'cancel']);
    Route::post('/bookings/{booking}/complete', [BookingController::class, 'complete']);
    Route::post('/bookings/{booking}/review', [BookingController::class, 'review']);
    Route::post('/bookings/{booking}/vouch', [BookingController::class, 'vouch']);
});
