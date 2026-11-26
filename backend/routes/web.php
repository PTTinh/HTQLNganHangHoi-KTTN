<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

// Fallback for public storage assets (question images & samples only; never expose private imports)
Route::get('/storage/{path}', function (string $path) {
    $normalized = ltrim($path, '/');
    if (str_contains($normalized, '..') || ! preg_match('#^(questions|samples)/#', $normalized)) {
        abort(404);
    }

    $disk = Storage::disk('public');
    if (! $disk->exists($normalized)) {
        abort(404);
    }

    return $disk->response($normalized);
})->where('path', '.*');

// Serve React SPA index.html in unified production deployment, or Laravel welcome view in backend-only mode
Route::get('/{any?}', function () {
    $spaIndex = public_path('index.html');
    if (file_exists($spaIndex)) {
        return response()->file($spaIndex);
    }

    return view('welcome');
})->where('any', '^(?!api(?:/|$)|storage(?:/|$)|up$).*$');
