<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

use Illuminate\Support\Facades\Http;

Route::get('/test-ml', function () {
    $response = Http::get('http://127.0.0.1:8001/match', ['query' => 'plumber']);
    return $response->json();
});
