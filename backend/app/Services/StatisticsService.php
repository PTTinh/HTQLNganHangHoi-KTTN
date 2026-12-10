<?php

namespace App\Services;

use App\Enums\AttemptStatus;
use App\Models\AttemptAnswer;
use App\Models\CheatLog;
use App\Models\ClassroomMember;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ExamQuestionSnapshot;
use Carbon\Carbon;

class StatisticsService
{
    /**
     * Get exam performance overview metrics.
     */
    public function getOverview(Exam $exam): array
    {
        // 1. Total assigned students
        $classroomIds = $exam->classrooms()->pluck('classrooms.id');
        $totalAssigned = ClassroomMember::whereIn('classroom_id', $classroomIds)
            ->where('status', 'approved')
            ->distinct('student_id')
            ->count('student_id');

        // 2. Attempts counts
        $attempts = ExamAttempt::where('exam_id', $exam->id)->notCancelled()->get();
        $attemptedStudentCount = $attempts->pluck('student_id')->unique()->count();
        $submittedAttempts = $attempts->filter(fn ($a) => in_array($a->status, [AttemptStatus::Submitted, AttemptStatus::AutoSubmitted, AttemptStatus::Violated]));
        $inProgressCount = $attempts->where('status', AttemptStatus::InProgress)->count();

        $scores = $submittedAttempts->pluck('total_score')->filter(fn ($s) => $s !== null)->values()->all();

        $count = count($scores);
        $avgScore = 0.0;
        $maxScore = 0.0;
        $minScore = 0.0;
        $medianScore = 0.0;
        $stdDev = 0.0;

        if ($count > 0) {
            sort($scores);
            $avgScore = round(array_sum($scores) / $count, 2);
            $maxScore = max($scores);
            $minScore = min($scores);

            // Median
            $mid = (int) floor($count / 2);
            $medianScore = ($count % 2 === 0)
                ? round(($scores[$mid - 1] + $scores[$mid]) / 2, 2)
                : (float) $scores[$mid];

            // Standard deviation
            $variance = 0.0;
            foreach ($scores as $s) {
                $variance += pow($s - $avgScore, 2);
            }
            $stdDev = round(sqrt($variance / $count), 2);
        }

        return [
            'total_assigned_students' => $totalAssigned,
            'completed_count' => $count,
            'completed_students_count' => $submittedAttempts->pluck('student_id')->unique()->count(),
            'in_progress_count' => $inProgressCount,
            'not_started_count' => max(0, $totalAssigned - $attemptedStudentCount),
            'avg_score' => $avgScore,
            'max_score' => $maxScore,
            'min_score' => $minScore,
            'median_score' => $medianScore,
            'std_deviation' => $stdDev,
            'total_score_scale' => $exam->total_score_scale,
        ];
    }

    /**
     * Get histogram score distribution (bins from 0 to scale).
     */
    public function getScoreDistribution(Exam $exam): array
    {
        $submittedAttempts = ExamAttempt::where('exam_id', $exam->id)
            ->notCancelled()
            ->whereIn('status', [AttemptStatus::Submitted, AttemptStatus::AutoSubmitted, AttemptStatus::Violated])
            ->whereNotNull('total_score')
            ->get();

        // Initialize bins for scale 10: [0, 1), [1, 2), ..., [9, 10]
        $bins = [];
        $scale = (int) ceil($exam->total_score_scale);
        for ($i = 0; $i < $scale; $i++) {
            $label = "{$i} - ".($i + 1);
            $bins[$label] = 0;
        }

        foreach ($submittedAttempts as $att) {
            $score = (float) $att->total_score;
            $binIndex = min($scale - 1, (int) floor($score));
            $label = "{$binIndex} - ".($binIndex + 1);
            if (isset($bins[$label])) {
                $bins[$label]++;
            }
        }

        $formatted = [];
        foreach ($bins as $range => $studentCount) {
            $formatted[] = [
                'range' => $range,
                'count' => $studentCount,
            ];
        }

        return $formatted;
    }

    /**
     * Item Analysis: difficulty index p, distractor %, and discrimination index D.
     */
    public function getItemAnalysis(Exam $exam): array
    {
        // 1. Get completed attempt IDs
        $attempts = ExamAttempt::where('exam_id', $exam->id)
            ->notCancelled()
            ->whereIn('status', [AttemptStatus::Submitted, AttemptStatus::AutoSubmitted, AttemptStatus::Violated])
            ->orderBy('total_score', 'desc')
            ->get();

        $totalCompleted = $attempts->count();
        if ($totalCompleted === 0) {
            return [];
        }

        // Top 27% and Bottom 27% groups for Discrimination Index D
        $groupSize = max(1, (int) round($totalCompleted * 0.27));
        $topAttemptIds = $attempts->take($groupSize)->pluck('id')->all();
        $bottomAttemptIds = $attempts->reverse()->take($groupSize)->pluck('id')->all();

        // 2. Fetch all answers for this exam and frozen snapshots
        $completedAttemptIds = $attempts->pluck('id')->all();
        $answers = AttemptAnswer::whereIn('attempt_id', $completedAttemptIds)
            ->with(['question.options'])
            ->get();
        $examSnapshots = ExamQuestionSnapshot::where('exam_id', $exam->id)
            ->get()
            ->keyBy('question_id');

        $questionGroups = $answers->groupBy('question_id');
        $itemStats = [];

        foreach ($questionGroups as $questionId => $qAnswers) {
            $question = $qAnswers->first()->question;
            $snap = $examSnapshots->get($questionId)?->snapshot
                ?? $qAnswers->first(fn ($a) => is_array($a->question_snapshot) && ! empty($a->question_snapshot))?->question_snapshot;

            if (! $question && ! $snap) {
                continue;
            }

            $attemptCount = $qAnswers->count();
            $correctCount = $qAnswers->where('is_correct', true)->count();
            $difficultyP = ($attemptCount > 0) ? round($correctCount / $attemptCount, 2) : 0.0;

            // Options distribution: prefer frozen exam/attempt snapshot so mid/post-exam bank edits never skew history
            $optionCounts = [];
            if ($snap && ! empty($snap['options'])) {
                $snapOptions = collect($snap['options'])
                    ->sortBy(fn ($o) => [(int) ($o['sort_order'] ?? 0), (int) ($o['id'] ?? 0)])
                    ->values();
                foreach ($snapOptions as $opt) {
                    $optId = (int) ($opt['id'] ?? 0);
                    $countChosen = $qAnswers->where('selected_option_id', $optId)->count();
                    $pct = ($attemptCount > 0) ? round(($countChosen / $attemptCount) * 100, 1) : 0;
                    $optionCounts[] = [
                        'option_id' => $optId,
                        'label' => $opt['label'] ?? '',
                        'is_correct' => ! empty($opt['is_correct']),
                        'content' => $opt['content'] ?? '',
                        'chosen_count' => $countChosen,
                        'percentage' => $pct,
                    ];
                }
            } elseif ($question) {
                foreach ($question->options as $opt) {
                    $countChosen = $qAnswers->where('selected_option_id', $opt->id)->count();
                    $pct = ($attemptCount > 0) ? round(($countChosen / $attemptCount) * 100, 1) : 0;
                    $optionCounts[] = [
                        'option_id' => $opt->id,
                        'label' => $opt->label,
                        'is_correct' => (bool) $opt->is_correct,
                        'content' => $opt->content,
                        'chosen_count' => $countChosen,
                        'percentage' => $pct,
                    ];
                }
            }

            // Discrimination index D = p(top) - p(bottom)
            $topAnswers = $qAnswers->whereIn('attempt_id', $topAttemptIds);
            $topCorrect = $topAnswers->where('is_correct', true)->count();
            $pTop = $topAnswers->isNotEmpty() ? $topCorrect / $topAnswers->count() : 0;

            $bottomAnswers = $qAnswers->whereIn('attempt_id', $bottomAttemptIds);
            $bottomCorrect = $bottomAnswers->where('is_correct', true)->count();
            $pBottom = $bottomAnswers->isNotEmpty() ? $bottomCorrect / $bottomAnswers->count() : 0;

            $discriminationD = round($pTop - $pBottom, 2);

            // Pedagogical recommendation
            $recommendations = [];
            if ($difficultyP > 0.85) {
                $recommendations[] = 'Câu hỏi quá dễ (tỉ lệ đúng > 85%), nên cân nhắc nâng cao độ khó.';
            } elseif ($difficultyP < 0.25) {
                $recommendations[] = 'Câu hỏi quá khó (tỉ lệ đúng < 25%), cần rà soát lại nội dung hoặc cách diễn đạt.';
            }

            if ($discriminationD < 0.20) {
                $recommendations[] = 'Độ phân biệt thấp (D < 0.20), câu hỏi chưa phân loại rõ thí sinh giỏi và yếu.';
            }

            // Check non-functioning distractors (< 5% selection on incorrect option)
            foreach ($optionCounts as $optData) {
                if (! $optData['is_correct'] && $optData['percentage'] < 5.0 && $attemptCount >= 10) {
                    $recommendations[] = "Phương án nhiễu [{$optData['label']}] chỉ có {$optData['percentage']}% thí sinh chọn (nhiễu kém hiệu quả).";
                }
            }

            if (empty($recommendations)) {
                $recommendations[] = 'Câu hỏi đạt chất lượng sư phạm tốt.';
            }

            $itemStats[] = [
                'question_id' => (int) $questionId,
                'content' => $snap['content'] ?? ($question?->content ?? ''),
                'difficulty_level' => $question?->difficulty?->value ?? 'remember',
                'attempt_count' => $attemptCount,
                'correct_count' => $correctCount,
                'difficulty_p' => $difficultyP,
                'discrimination_d' => $discriminationD,
                'options_distribution' => $optionCounts,
                'recommendations' => $recommendations,
            ];
        }

        return $itemStats;
    }

    /**
     * Get live monitoring data for in_progress attempts.
     */
    public function getMonitorData(Exam $exam): array
    {
        $inProgress = ExamAttempt::with(['student:id,full_name,student_code,email'])
            ->notCancelled()
            ->withCount([
                'answers as answered_count' => fn ($q) => $q->whereNotNull('selected_option_id'),
            ])
            ->withMax('cheatLogs', 'detected_at')
            ->addSelect(['latest_activity_type' => CheatLog::select('violation_type')->whereColumn('attempt_id', 'exam_attempts.id')->latest('id')->limit(1)])
            ->where('exam_id', $exam->id)
            ->where('status', AttemptStatus::InProgress)
            ->get();

        return $inProgress->map(function ($att) use ($exam) {
            $att->setRelation('exam', $exam);

            return [
                'attempt_id' => $att->id,
                'student_id' => $att->student_id,
                'full_name' => $att->student->full_name,
                'student_code' => $att->student->student_code,
                'started_at' => $att->started_at->toISOString(),
                'remaining_seconds' => $att->remainingSeconds(),
                'total_questions' => $att->total_questions,
                'answered_count' => (int) $att->answered_count,
                'answers_revision' => $att->answers_revision,
                'violation_count' => $att->violation_count,
                'last_seen_at' => $att->last_seen_at?->toISOString(),
                'connection_stale' => ! $att->last_seen_at || $att->last_seen_at->lt(now()->subSeconds(45)),
                'needs_review_at' => $att->needs_review_at?->toISOString(),
                'transfer_requested' => $att->pending_session_hash !== null,
                'latest_activity_type' => $att->latest_activity_type,
                'latest_warning_at' => $att->cheat_logs_max_detected_at
                    ? Carbon::parse($att->cheat_logs_max_detected_at, config('app.timezone'))->toISOString() : null,
            ];
        })->all();
    }
}
