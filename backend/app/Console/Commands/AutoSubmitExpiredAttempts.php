<?php

namespace App\Console\Commands;

use App\Enums\AttemptStatus;
use App\Models\ExamAttempt;
use App\Models\SystemSetting;
use App\Services\GradingService;
use Illuminate\Console\Command;

class AutoSubmitExpiredAttempts extends Command
{
    protected $signature = 'attempts:auto-submit';

    protected $description = 'Scan and automatically submit all expired in-progress exam attempts';

    public function handle(GradingService $gradingService): int
    {
        $graceSeconds = (int) SystemSetting::getValue('grace_period_seconds', config('exam.default_grace_period_seconds', 10));
        $threshold = now()->subSeconds($graceSeconds);

        $count = 0;
        ExamAttempt::where('status', AttemptStatus::InProgress)
            ->notCancelled()
            ->where(function ($query) use ($threshold) {
                $query->where('expires_at', '<', $threshold)
                    ->orWhereHas('exam', fn ($exam) => $exam->where('status', 'closed'))
                    ->orWhere(function ($query) {
                        $query->where('is_time_extended', false)
                            ->whereHas('exam', fn ($exam) => $exam->where('end_time', '<', now()));
                    });
            })
            ->chunkById(25, function ($attempts) use ($gradingService, &$count) {
                foreach ($attempts as $attempt) {
                    if ($gradingService->autoSubmitIfDue($attempt)->status === AttemptStatus::AutoSubmitted) {
                        $count++;
                    }
                }
            });

        $this->info("Successfully auto-submitted {$count} expired exam attempt(s).");

        return Command::SUCCESS;
    }
}
