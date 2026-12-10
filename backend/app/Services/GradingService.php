<?php

namespace App\Services;

use App\Enums\AttemptStatus;
use App\Enums\ReviewMode;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ProctorEvent;
use App\Models\QuestionOption;
use Illuminate\Support\Facades\DB;

class GradingService
{
    public function closeExam(Exam $exam): void
    {
        DB::transaction(function () use ($exam) {
            $exam = Exam::whereKey($exam->id)->lockForUpdate()->firstOrFail();
            $exam->update(['status' => 'closed', 'closed_at' => $exam->closed_at ?? now()]);

        });
        $exam->refresh();
    }

    public function autoSubmitIfDue(ExamAttempt $attempt): ExamAttempt
    {
        return DB::transaction(function () use ($attempt) {
            $exam = Exam::whereKey($attempt->exam_id)->sharedLock()->firstOrFail();
            $attempt = ExamAttempt::whereKey($attempt->id)->lockForUpdate()->firstOrFail();
            $attempt->setRelation('exam', $exam);

            return $attempt->isInProgress() && $attempt->shouldAutoSubmitNow()
                ? $this->grade($attempt, AttemptStatus::AutoSubmitted->value)
                : $attempt;
        });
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
        if (! $attempt->isInProgress()) {
            return $attempt;
        }

        return DB::transaction(function () use ($attempt, $status, $finalAnswers) {
            $exam = Exam::whereKey($attempt->exam_id)->sharedLock()->firstOrFail();
            $attempt = ExamAttempt::whereKey($attempt->id)->lockForUpdate()->firstOrFail()->setRelation('exam', $exam);
            if (! $attempt->isInProgress()) {
                return $attempt;
            }
            $answers = AttemptAnswer::where('attempt_id', $attempt->id)->get();
            // The submit endpoint checks answer versions while holding the attempt lock.
            if (! empty($finalAnswers)) {
                $existingAnswers = $answers->keyBy('question_id');
                foreach ($finalAnswers as $ans) {
                    $qId = (int) ($ans['question_id'] ?? 0);
                    $answer = $existingAnswers->get($qId);
                    $optId = isset($ans['selected_option_id']) ? (int) $ans['selected_option_id'] : null;
                    if (! $answer || ! $answer->acceptsOption($optId)) {
                        continue;
                    }
                    $newFlag = (bool) ($ans['is_flagged'] ?? $answer->is_flagged);
                    $changed = ($answer->selected_option_id !== $optId) || ((bool) $answer->is_flagged !== $newFlag);

                    $answer->fill([
                        'selected_option_id' => $optId,
                        'is_flagged' => $newFlag,
                        'sync_version' => (int) $answer->sync_version + ($changed ? 1 : 0),
                        'updated_at' => now(),
                    ]);
                }
            }

            // 2. Grade from frozen attempt question snapshots (falling back to live options for legacy rows)
            $legacySelectedIds = $answers
                ->filter(fn ($a) => ! is_array($a->question_snapshot) || empty($a->question_snapshot))
                ->pluck('selected_option_id')
                ->filter()
                ->all();

            $legacyCorrectOptionIds = ! empty($legacySelectedIds)
                ? QuestionOption::whereIn('id', $legacySelectedIds)->where('is_correct', true)->pluck('question_id', 'id')
                : collect();

            $rows = [];
            foreach ($answers as $ans) {
                $isCorrect = false;
                $selectedOptId = $ans->selected_option_id !== null ? (int) $ans->selected_option_id : null;

                if ($selectedOptId !== null && in_array($selectedOptId, $ans->options_order ?? [], true)) {
                    $snap = is_array($ans->question_snapshot) && ! empty($ans->question_snapshot)
                        ? $ans->question_snapshot
                        : null;

                    if ($snap) {
                        foreach ($snap['options'] ?? [] as $opt) {
                            if ((int) ($opt['id'] ?? 0) === $selectedOptId) {
                                $isCorrect = ! empty($opt['is_correct']);
                                break;
                            }
                        }
                    } else {
                        $isCorrect = $legacyCorrectOptionIds->get($selectedOptId) === $ans->question_id;
                    }
                }

                $ans->fill([
                    'is_correct' => $isCorrect,
                    'score_earned' => $isCorrect ? $ans->max_score : 0,
                ]);
                $rows[] = $ans->getAttributes();
            }

            // One batch write per attempt; preserve the frozen paper and per-answer versions.
            if ($rows !== []) {
                AttemptAnswer::upsert($rows, ['id'], ['selected_option_id', 'is_flagged', 'sync_version', 'updated_at', 'is_correct', 'score_earned']);
            }
            $correctCount = $answers->where('is_correct', true)->count();
            $rawEarned = (float) $answers->sum('score_earned');
            $rawMax = (float) $answers->sum('max_score');

            // Scale total score to exam->total_score_scale
            $examScale = (float) $attempt->exam->total_score_scale;
            $scaledScore = ($rawMax > 0) ? round(($rawEarned / $rawMax) * $examScale, 2) : 0.0;

            // 4. Update attempt record
            $attempt->update([
                'status' => $status,
                'answers_revision' => $attempt->answers_revision + 1,
                'needs_review_at' => null,
                'submitted_at' => now(),
                'correct_count' => $correctCount,
                'total_score' => $scaledScore,
            ]);

            ProctorEvent::create(['attempt_id' => $attempt->id, 'type' => $status, 'created_at' => $attempt->submitted_at]);

            return $attempt->fresh();
        });
    }

    /**
     * Format result payload for student according to exam's review_mode (or full details for teacher/admin review).
     */
    public function formatReviewResult(ExamAttempt $attempt, bool $forceFullDetails = false): array
    {
        $attempt->load('exam:id,title,exam_code,status,total_score_scale,review_mode,end_time');
        $exam = $attempt->exam;
        $reviewMode = $exam->review_mode;

        // Determine if review is currently permitted
        $canViewDetails = false;
        $canViewScore = true;

        if ($forceFullDetails) {
            $canViewScore = true;
            $canViewDetails = true;
        } elseif ($attempt->isCancelled() || $reviewMode === ReviewMode::NoReview) {
            $canViewScore = false;
            $canViewDetails = false;
        } elseif ($reviewMode === ReviewMode::ScoreOnly) {
            $canViewScore = true;
            $canViewDetails = false;
        } elseif ($reviewMode === ReviewMode::FullReview) {
            $canViewScore = true;
            $canViewDetails = true;
        } elseif ($reviewMode === ReviewMode::AfterClosed) {
            $isClosed = $exam->canRevealAfterClosedReview();
            $canViewScore = true;
            $canViewDetails = $isClosed;
        }

        $base = [
            'attempt_id' => $attempt->id,
            'attempt_number' => $attempt->attempt_number,
            'intervention' => $attempt->interventionReceipt(),
            'exam_title' => $exam->title,
            'exam_code' => $exam->exam_code,
            'status' => $attempt->isCancelled() ? 'cancelled' : $attempt->status->value,
            'cancelled_at' => $attempt->cancelled_at?->toISOString(),
            'started_at' => $attempt->started_at->toISOString(),
            'submitted_at' => $attempt->submitted_at?->toISOString(),
            'server_time' => now()->toISOString(),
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
            $attempt->loadMissing('answers');
            if ($attempt->answers->contains(fn ($answer) => empty($answer->question_snapshot))) {
                $attempt->loadMissing('answers.question.options');
            }
            $alphabet = ['A', 'B', 'C', 'D', 'E', 'F'];
            $reviewQuestions = [];

            foreach ($attempt->answers as $ans) {
                $snap = is_array($ans->question_snapshot) && ! empty($ans->question_snapshot)
                    ? $ans->question_snapshot
                    : null;
                $q = $snap ? null : $ans->question;

                if ($snap) {
                    $optionsMap = collect($snap['options'] ?? [])->keyBy('id');
                    $content = $snap['content'] ?? ($q?->content ?? '');
                    $explanation = $snap['explanation'] ?? null;
                } else {
                    $optionsMap = $q ? $q->options->keyBy('id') : collect();
                    $content = $q?->content ?? '';
                    $explanation = $q?->explanation;
                }

                $formattedOptions = [];

                foreach ($ans->options_order as $idx => $optId) {
                    if (isset($optionsMap[$optId])) {
                        $opt = $optionsMap[$optId];
                        if (is_array($opt)) {
                            $formattedOptions[] = [
                                'id' => (int) $opt['id'],
                                'display_label' => $alphabet[$idx] ?? chr(65 + $idx),
                                'content' => $opt['content'],
                                'is_correct' => (bool) ($opt['is_correct'] ?? false),
                            ];
                        } else {
                            $opt->makeVisible('is_correct');
                            $formattedOptions[] = [
                                'id' => $opt->id,
                                'display_label' => $alphabet[$idx] ?? chr(65 + $idx),
                                'content' => $opt->content,
                                'is_correct' => (bool) $opt->is_correct,
                            ];
                        }
                    }
                }

                $reviewQuestions[] = [
                    'question_id' => $ans->question_id,
                    'question_order' => $ans->question_order,
                    'content' => $content,
                    'explanation' => $explanation,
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
