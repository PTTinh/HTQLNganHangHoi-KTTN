<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('exam_question_snapshots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exam_id')->constrained('exams')->cascadeOnDelete();
            $table->foreignId('question_id')->constrained('questions')->restrictOnDelete();
            $table->json('snapshot');
            $table->timestamps();

            $table->unique(['exam_id', 'question_id']);
        });

        Schema::table('attempt_answers', function (Blueprint $table) {
            $table->json('question_snapshot')->nullable()->after('options_order');
            $table->unsignedInteger('sync_version')->default(0)->after('score_earned');
        });
    }

    public function down(): void
    {
        Schema::table('attempt_answers', function (Blueprint $table) {
            $table->dropColumn(['question_snapshot', 'sync_version']);
        });

        Schema::dropIfExists('exam_question_snapshots');
    }
};
