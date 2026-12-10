<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cheat_logs', function (Blueprint $table) {
            $table->string('violation_type', 32)->change();
            // Historical entries contributed to the original warning count.
            $table->boolean('counted')->default(true);
        });
        Schema::table('proctor_events', function (Blueprint $table) {
            $table->uuid('request_id')->nullable();
            $table->unique(['attempt_id', 'request_id']);
            $table->text('public_message')->nullable();
            $table->timestamp('read_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('proctor_events', function (Blueprint $table) {
            $table->dropUnique(['attempt_id', 'request_id']);
            $table->dropColumn(['request_id', 'public_message', 'read_at']);
        });
        // Keep the widened type so existing viewport observations remain readable.
        Schema::table('cheat_logs', fn (Blueprint $table) => $table->dropColumn('counted'));
    }
};
