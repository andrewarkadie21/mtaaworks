<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\JobPostingController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/jobs', [JobPostingController::class, 'index']);
    Route::get('/jobs/mine', [JobPostingController::class, 'mine']);
    Route::get('/jobs/{job}/matches', [JobPostingController::class, 'matches']);
    Route::get('/jobs/{job}', [JobPostingController::class, 'show']);
    Route::post('/jobs', [JobPostingController::class, 'store']);
});
