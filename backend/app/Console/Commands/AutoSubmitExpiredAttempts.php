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

        $expiredAttempts = ExamAttempt::where('status', AttemptStatus::InProgress)
            ->where('expires_at', '<', $threshold)
            ->get();

        $count = 0;

        foreach ($expiredAttempts as $attempt) {
            if ($gradingService->autoSubmitIfDue($attempt)->status === AttemptStatus::AutoSubmitted) {
                $count++;
            }
        }

        $this->info("Successfully auto-submitted {$count} expired exam attempt(s).");

        return Command::SUCCESS;
    }
}
