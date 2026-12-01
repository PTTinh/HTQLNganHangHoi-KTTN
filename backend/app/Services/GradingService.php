<?php

namespace App\Services;

use App\Enums\AttemptStatus;
use App\Enums\ReviewMode;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\QuestionOption;
use Illuminate\Support\Facades\DB;

class GradingService
{
    public function closeExam(Exam $exam): void
    {
        DB::transaction(function () use ($exam) {
            $exam = Exam::whereKey($exam->id)->lockForUpdate()->firstOrFail();
            $exam->update(['status' => 'closed']);
            foreach ($exam->attempts()->where('status', AttemptStatus::InProgress)->get() as $attempt) {
                $this->grade($attempt, AttemptStatus::AutoSubmitted->value);
            }
        });
        $exam->refresh();
    }

    /**
     * Grade an exam attempt.
     *
     * @param  string  $status  'submitted', 'auto_submitted', 'violated'
     * @param  array  $finalAnswers  Optional array of ['question_id', 'selected_option_id', 'is_flagged']
     */
    public function grade(ExamAttempt $attempt, string $status = 'submitted', array $finalAnswers = []): ExamAttempt
    {
        // If already graded, return
        if ($attempt->status !== AttemptStatus::InProgress) {
            return $attempt;
        }

        return DB::transaction(function () use ($attempt, $status, $finalAnswers) {
            $attempt = ExamAttempt::whereKey($attempt->id)->lockForUpdate()->firstOrFail();
            if (! $attempt->isInProgress()) {
                return $attempt;
            }
            // 1. Sync final answers if provided
            if (! empty($finalAnswers)) {
                $existingAnswers = $attempt->answers()->get()->keyBy('question_id');
                foreach ($finalAnswers as $ans) {
                    $qId = (int) ($ans['question_id'] ?? 0);
                    $answer = $existingAnswers->get($qId);
                    $optId = isset($ans['selected_option_id']) ? (int) $ans['selected_option_id'] : null;
                    if (! $answer || ($optId !== null && ! in_array($optId, $answer->options_order ?? [], true))) {
                        continue;
                    }
                    $answer->update([
                        'selected_option_id' => $optId,
                        'is_flagged' => $ans['is_flagged'] ?? $answer->is_flagged,
                    ]);
                }
            }

            // 2. Perform SQL grading using JOIN with question_options (MySQL) or portable fallback
            if (DB::getDriverName() === 'mysql') {
                DB::statement('
                    UPDATE attempt_answers aa
                    LEFT JOIN question_options qo ON aa.selected_option_id = qo.id AND qo.question_id = aa.question_id
                    SET aa.is_correct = IF(qo.is_correct = 1, 1, 0),
                        aa.score_earned = IF(qo.is_correct = 1, aa.max_score, 0)
                    WHERE aa.attempt_id = ?
                ', [$attempt->id]);
            } else {
                $answers = AttemptAnswer::where('attempt_id', $attempt->id)->get();
                $selectedIds = $answers->pluck('selected_option_id')->filter()->all();
                $correctOptionIds = ! empty($selectedIds)
                    ? QuestionOption::whereIn('id', $selectedIds)->where('is_correct', true)->pluck('question_id', 'id')
                    : collect();

                foreach ($answers as $ans) {
                    $isCorrect = $ans->selected_option_id && $correctOptionIds->get($ans->selected_option_id) === $ans->question_id;
                    $ans->update([
                        'is_correct' => $isCorrect,
                        'score_earned' => $isCorrect ? $ans->max_score : 0,
                    ]);
                }
            }

            // 3. Aggregate totals
            $totals = AttemptAnswer::where('attempt_id', $attempt->id)
                ->selectRaw('
                    COUNT(CASE WHEN is_correct = 1 THEN 1 END) as correct_count,
                    SUM(score_earned) as total_earned,
                    SUM(max_score) as total_max
                ')
                ->first();

            $correctCount = (int) ($totals->correct_count ?? 0);
            $rawEarned = (float) ($totals->total_earned ?? 0.0);
            $rawMax = (float) ($totals->total_max ?? 0.0);

            // Scale total score to exam->total_score_scale
            $examScale = (float) $attempt->exam->total_score_scale;
            $scaledScore = ($rawMax > 0) ? round(($rawEarned / $rawMax) * $examScale, 2) : 0.0;

            // 4. Update attempt record
            $attempt->update([
                'status' => $status,
                'submitted_at' => now(),
                'correct_count' => $correctCount,
                'total_score' => $scaledScore,
            ]);

            return $attempt->fresh();
        });
    }

    /**
     * Format result payload for student according to exam's review_mode (or full details for teacher/admin review).
     */
    public function formatReviewResult(ExamAttempt $attempt, bool $forceFullDetails = false): array
    {
        $attempt->load(['exam:id,title,exam_code,status,total_score_scale,review_mode,end_time', 'answers.question.options']);
        $exam = $attempt->exam;
        $reviewMode = $exam->review_mode;

        // Determine if review is currently permitted
        $canViewDetails = false;
        $canViewScore = true;

        if ($forceFullDetails) {
            $canViewScore = true;
            $canViewDetails = true;
        } elseif ($reviewMode === ReviewMode::NoReview) {
            $canViewScore = false;
            $canViewDetails = false;
        } elseif ($reviewMode === ReviewMode::ScoreOnly) {
            $canViewScore = true;
            $canViewDetails = false;
        } elseif ($reviewMode === ReviewMode::FullReview) {
            $canViewScore = true;
            $canViewDetails = true;
        } elseif ($reviewMode === ReviewMode::AfterClosed) {
            $isClosed = $exam->isClosed();
            $canViewScore = true;
            $canViewDetails = $isClosed;
        }

        $base = [
            'attempt_id' => $attempt->id,
            'attempt_number' => $attempt->attempt_number,
            'exam_title' => $exam->title,
            'exam_code' => $exam->exam_code,
            'status' => $attempt->status->value,
            'started_at' => $attempt->started_at->toISOString(),
            'submitted_at' => $attempt->submitted_at?->toISOString(),
            'total_questions' => $attempt->total_questions,
            'violation_count' => $attempt->violation_count,
            'review_mode' => $reviewMode->value,
            'can_view_score' => $canViewScore,
            'can_view_details' => $canViewDetails,
        ];

        if ($canViewScore) {
            $base['total_score'] = $attempt->total_score;
            $base['total_score_scale'] = $exam->total_score_scale;
            $base['correct_count'] = $attempt->correct_count;
        }

        if ($canViewDetails) {
            $alphabet = ['A', 'B', 'C', 'D', 'E', 'F'];
            $reviewQuestions = [];

            foreach ($attempt->answers as $ans) {
                $q = $ans->question;
                $optionsMap = $q->options->keyBy('id');
                $formattedOptions = [];

                foreach ($ans->options_order as $idx => $optId) {
                    if (isset($optionsMap[$optId])) {
                        $opt = $optionsMap[$optId];
                        $opt->makeVisible('is_correct');
                        $formattedOptions[] = [
                            'id' => $opt->id,
                            'display_label' => $alphabet[$idx] ?? chr(65 + $idx),
                            'content' => $opt->content,
                            'is_correct' => (bool) $opt->is_correct,
                        ];
                    }
                }

                $reviewQuestions[] = [
                    'question_id' => $q->id,
                    'question_order' => $ans->question_order,
                    'content' => $q->content,
                    'explanation' => $q->explanation,
                    'max_score' => $ans->max_score,
                    'score_earned' => $ans->score_earned,
                    'is_correct' => $ans->is_correct,
                    'selected_option_id' => $ans->selected_option_id,
                    'options' => $formattedOptions,
                ];
            }

            $base['questions'] = $reviewQuestions;
        }

        return $base;
    }
}
