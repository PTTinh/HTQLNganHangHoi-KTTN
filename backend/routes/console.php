<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('attempts:auto-submit')->everyMinute();
Schedule::command('auth:prune-pending-registrations')->everyFifteenMinutes();
Schedule::command('queue:work database --queue=account-mail --stop-when-empty --max-time=45')
    ->everyMinute()
    ->withoutOverlapping(5)
    ->runInBackground();
Schedule::command('auth:clear-resets')->daily();
