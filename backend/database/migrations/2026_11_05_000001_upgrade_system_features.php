<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('classrooms', function (Blueprint $table) {
            $table->boolean('require_approval')->default(false)->after('is_active');
        });

        Schema::table('questions', function (Blueprint $table) {
            // private | pending_public | public (existing data stays public)
            $table->string('visibility', 20)->default('public')->after('is_active')->index();
            $table->json('tags')->nullable()->after('visibility');
        });

        Schema::table('document_imports', function (Blueprint $table) {
            $table->longText('draft_data')->nullable()->after('status');
        });

        Schema::table('exams', function (Blueprint $table) {
            // highest | latest | average
            $table->string('grading_method', 20)->default('highest')->after('max_attempts');
        });

        Schema::create('question_feedbacks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('question_id')->constrained('questions')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('attempt_id')->nullable()->constrained('exam_attempts')->nullOnDelete();
            $table->foreignId('exam_id')->nullable()->constrained('exams')->nullOnDelete();
            $table->text('content');
            $table->text('teacher_reply')->nullable();
            $table->foreignId('replied_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 20)->default('pending')->index(); // pending | resolved | dismissed
            $table->timestamps();
        });

        Schema::create('student_practice_decks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->string('title', 255);
            $table->text('description')->nullable();
            $table->string('original_filename', 255)->nullable();
            $table->longText('questions_json');
            $table->unsignedInteger('question_count')->default(0);
            $table->unsignedInteger('attempts_count')->default(0);
            $table->decimal('best_score', 5, 2)->nullable();
            $table->decimal('last_score', 5, 2)->nullable();
            $table->timestamps();
        });

        Schema::create('system_settings', function (Blueprint $table) {
            $table->string('key', 100)->primary();
            $table->text('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');
        Schema::dropIfExists('student_practice_decks');
        Schema::dropIfExists('question_feedbacks');

        Schema::table('exams', function (Blueprint $table) {
            $table->dropColumn('grading_method');
        });
        Schema::table('document_imports', function (Blueprint $table) {
            $table->dropColumn('draft_data');
        });
        Schema::table('questions', function (Blueprint $table) {
            $table->dropIndex(['visibility']);
            $table->dropColumn(['visibility', 'tags']);
        });
        Schema::table('classrooms', function (Blueprint $table) {
            $table->dropColumn('require_approval');
        });
    }
};
