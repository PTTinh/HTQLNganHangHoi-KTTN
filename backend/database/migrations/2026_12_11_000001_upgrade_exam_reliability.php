<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exams', function (Blueprint $table) {
            // Existing exams retain the policy already announced to students.
            $table->string('violation_policy', 24)->default('auto_submit');
            $table->boolean('single_writer')->default(false);
            $table->timestamp('closed_at')->nullable();
        });
        Schema::table('exam_attempts', function (Blueprint $table) {
            $table->unsignedBigInteger('answers_revision')->default(0);
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamp('needs_review_at')->nullable();
            $table->char('write_session_hash', 64)->nullable();
            $table->char('pending_session_hash', 64)->nullable();
        });
        Schema::table('cheat_logs', function (Blueprint $table) {
            $table->uuid('event_id')->nullable();
            $table->timestamp('client_detected_at')->nullable();
            $table->unique(['attempt_id', 'event_id']);
        });
        Schema::create('proctor_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('attempt_id')->constrained('exam_attempts')->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('type', 32);
            $table->text('details')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['attempt_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('proctor_events');
        Schema::table('cheat_logs', function (Blueprint $table) {
            // MySQL may have replaced the FK's implicit index with our composite unique index.
            $table->index('attempt_id', 'cheat_logs_attempt_restore_index');
        });
        Schema::table('cheat_logs', function (Blueprint $table) {
            $table->dropUnique(['attempt_id', 'event_id']);
            $table->dropColumn(['event_id', 'client_detected_at']);
        });
        Schema::table('exam_attempts', function (Blueprint $table) {
            $table->dropColumn(['answers_revision', 'last_seen_at', 'needs_review_at', 'write_session_hash', 'pending_session_hash']);
        });
        Schema::table('exams', fn (Blueprint $table) => $table->dropColumn(['violation_policy', 'single_writer', 'closed_at']));
    }
};
