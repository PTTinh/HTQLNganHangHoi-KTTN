<?php

use App\Enums\AttemptStatus;
use App\Enums\ExamType;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\ExamQuestionSnapshot;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Exam::query()->where('status', 'published')->where('exam_type', ExamType::Fixed)
            ->with('examQuestions:id,exam_id,question_id')
            ->chunkById(50, function ($exams) {
                foreach ($exams as $exam) {
                    ExamQuestionSnapshot::freezeForExam($exam->id, $exam->examQuestions->pluck('question_id')->all());
                }
            });

        AttemptAnswer::query()->whereNull('question_snapshot')
            ->whereHas('attempt', fn ($query) => $query->where('status', AttemptStatus::InProgress))
            ->with('attempt:id,exam_id')
            ->chunkById(200, function ($answers) {
                foreach ($answers->groupBy('attempt.exam_id') as $examId => $examAnswers) {
                    $snapshots = ExamQuestionSnapshot::freezeForExam($examId, $examAnswers->pluck('question_id')->all());
                    foreach ($examAnswers as $answer) {
                        $answer->update(['question_snapshot' => $snapshots[$answer->question_id]]);
                    }
                }
            });

        Schema::table('attempt_answers', function (Blueprint $table) {
            // Selected IDs refer to immutable options embedded in the attempt snapshot.
            $table->dropForeign(['selected_option_id']);
        });
    }

    public function down(): void
    {
        $hasFrozenSelections = DB::table('attempt_answers')
            ->leftJoin('question_options', 'question_options.id', '=', 'attempt_answers.selected_option_id')
            ->whereNotNull('attempt_answers.selected_option_id')
            ->whereNull('question_options.id')
            ->exists();

        if ($hasFrozenSelections) {
            throw new RuntimeException('Cannot restore the live option foreign key while attempts contain frozen selections.');
        }

        Schema::table('attempt_answers', function (Blueprint $table) {
            $table->foreign('selected_option_id')->references('id')->on('question_options')->nullOnDelete();
        });
    }
};
