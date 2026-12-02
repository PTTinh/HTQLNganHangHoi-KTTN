<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('student_code_verified')->default(false)->after('student_code');
            $table->timestamp('pending_registration_expires_at')->nullable()->after('email_verification_required');
        });

        // The legacy schema recorded no proof that a student code was assigned by staff.
        // An untouched, unverified account with its verification challenge can finish registration
        // during a fresh grace window after the upgrade.
        DB::table('users')
            ->whereIn('role', ['student', 'teacher'])
            ->where('status', 'active')
            ->where('email_verification_required', true)
            ->whereNull('email_verified_at')
            ->whereColumn('updated_at', 'created_at')
            ->whereExists(function ($query) {
                $query->selectRaw('1')->from('account_email_codes')
                    ->whereColumn('account_email_codes.user_id', 'users.id')
                    ->whereColumn('account_email_codes.email', 'users.email')
                    ->where('account_email_codes.purpose', 'verify');
            })
            ->whereNotExists(function ($query) {
                $query->selectRaw('1')->from('classroom_members')
                    ->whereColumn('classroom_members.student_id', 'users.id');
            })
            ->update(['pending_registration_expires_at' => now()->addMinutes(30)]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['student_code_verified', 'pending_registration_expires_at']);
        });
    }
};
