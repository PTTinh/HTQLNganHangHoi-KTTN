<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('exams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('teacher_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
            $table->foreignId('import_id')->nullable()->constrained('document_imports')->nullOnDelete();
            $table->string('title', 255);
            $table->text('description')->nullable();
            $table->string('exam_code', 20)->unique();
            $table->enum('exam_type', ['fixed', 'matrix']);
            $table->unsignedInteger('duration_minutes');
            $table->dateTime('start_time');
            $table->dateTime('end_time');
            $table->unsignedInteger('max_attempts')->default(1);
            $table->decimal('total_score_scale', 5, 2)->default(10.00);
            $table->boolean('shuffle_questions')->default(true);
            $table->boolean('shuffle_options')->default(true);
            $table->enum('review_mode', ['no_review', 'score_only', 'full_review', 'after_closed'])->default('after_closed');
            $table->unsignedInteger('max_cheat_warnings')->default(3);
            $table->string('access_password', 100)->nullable();
            $table->enum('status', ['draft', 'published', 'closed'])->default('draft');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('exams');
    }
};

