<?php

namespace App\Console\Commands;

use App\Services\AccountEmailService;
use Illuminate\Console\Command;

class PrunePendingRegistrations extends Command
{
    protected $signature = 'auth:prune-pending-registrations';

    protected $description = 'Delete expired unverified self-registrations so their email and student_code can be reused';

    public function handle(AccountEmailService $emails): int
    {
        $deleted = $emails->pruneExpiredPendingRegistrations();
        $this->info("Pruned {$deleted} expired pending registration(s).");

        return self::SUCCESS;
    }
}
