<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('exam_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exam_id')->constrained('exams')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('attempt_number')->default(1);
            $table->dateTime('started_at');
            $table->dateTime('expires_at');
            $table->dateTime('submitted_at')->nullable();
            $table->unsignedInteger('total_questions');
            $table->unsignedInteger('correct_count')->default(0);
            $table->decimal('total_score', 5, 2)->nullable();
            $table->unsignedInteger('violation_count')->default(0);
            $table->string('ip_address', 45)->nullable();
            $table->enum('status', ['in_progress', 'submitted', 'auto_submitted', 'violated'])->default('in_progress');
            $table->timestamps();

            $table->index(['exam_id', 'student_id']);
            $table->index(['status', 'expires_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('exam_attempts');
    }
};

