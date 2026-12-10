<?php

use App\Models\AiQuestionReview;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('attempts:auto-submit')->everyMinute()->withoutOverlapping(5);
Schedule::command('auth:prune-pending-registrations')->everyFifteenMinutes();
Schedule::command('queue:work database --queue=account-mail --stop-when-empty --max-time=45')
    ->everyMinute()
    ->withoutOverlapping(5);
Schedule::command('auth:clear-resets')->daily();

if (config('ai_review.enabled')) {
    Schedule::command('queue:work database --queue=ai-review --stop-when-empty --max-time=45 --timeout=35')
        ->everyMinute()->withoutOverlapping(5);
}
Schedule::call(function () {
    AiQuestionReview::where('created_at', '<', now()->subDays(30))->delete();
    DB::table('ai_review_budgets')->where('day', '<', now()->subDays(30)->toDateString())->delete();
})->daily()->name('ai-review:prune')->withoutOverlapping();
