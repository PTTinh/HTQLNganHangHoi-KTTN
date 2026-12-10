<?php

namespace App\Services;

use App\Enums\AttemptStatus;
use App\Enums\ExamType;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ExamQuestionSnapshot;
use App\Models\Question;
use App\Models\QuestionOption;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AttemptService
{
    public function __construct(
        protected MatrixGeneratorService $matrixService
    ) {}

    /**
     * Start or resume an exam attempt for a student.
     */
    public function start(Exam $exam, User $student, ?string $password = null, ?string $ip = null): ExamAttempt
    {
        // 1. Verify exam status and opening time
        if (! $exam->isPublished()) {
            throw ValidationException::withMessages(['exam' => ['Kỳ thi chưa được phát hành hoặc đã bị đóng.']]);
        }

        if (now()->lt($exam->start_time)) {
            throw ValidationException::withMessages(['exam' => ['Kỳ thi chưa đến thời gian mở ('.$exam->start_time->format('H:i d/m/Y').').']]);
        }

        // 2. Verify classroom membership if assigned to classrooms
        if (! $exam->isAvailableToStudent($student->id)) {
            throw ValidationException::withMessages(['exam' => ['Bạn không thuộc danh sách lớp học được giao đề thi này.']]);
        }

        // 3. Resume active attempt or finalize an expired one in its own committed transaction
        $resumable = DB::transaction(function () use ($exam, $student) {
            $lockedExam = Exam::whereKey($exam->id)->sharedLock()->firstOrFail();
            User::whereKey($student->id)->lockForUpdate()->firstOrFail();

            if (! $lockedExam->isPublished()) {
                throw ValidationException::withMessages(['exam' => ['Kỳ thi chưa được phát hành hoặc đã bị đóng.']]);
            }

            $existing = ExamAttempt::with('exam')
                ->notCancelled()
                ->where('exam_id', $lockedExam->id)
                ->where('student_id', $student->id)
                ->where('status', AttemptStatus::InProgress)
                ->lockForUpdate()
                ->first();

            if (! $existing) {
                return null;
            }

            if ($existing->shouldAutoSubmitNow()) {
                app(GradingService::class)->grade($existing, AttemptStatus::AutoSubmitted->value);

                return null;
            }

            return $existing;
        });

        if ($resumable) {
            return $resumable;
        }

        // 4. Starting a new attempt requires the exam window to still be open
        if (now()->gt($exam->end_time)) {
            throw ValidationException::withMessages(['exam' => ['Kỳ thi đã kết thúc vào lúc '.$exam->end_time->format('H:i d/m/Y').'.']]);
        }

        // 5. Verify password if required for starting a new attempt
        if (! empty($exam->access_password)) {
            $storedPassword = $exam->access_password;
            $isHashed = str_starts_with($storedPassword, '$2y$') || str_starts_with($storedPassword, '$2a$') || str_starts_with($storedPassword, '$argon2');
            $passwordValid = ! empty($password) && (
                $isHashed ? Hash::check($password, $storedPassword) : hash_equals($storedPassword, $password)
            );

            if (! $passwordValid) {
                throw ValidationException::withMessages([
                    'access_password' => ['Mật khẩu phòng thi không chính xác hoặc chưa được nhập.'],
                ]);
            }
        }

        // 6. Initialize new attempt inside locked transaction to prevent concurrent start race conditions
        return DB::transaction(function () use ($exam, $student, $ip) {
            $lockedExam = Exam::whereKey($exam->id)->sharedLock()->firstOrFail();
            User::whereKey($student->id)->lockForUpdate()->firstOrFail();

            if (! $lockedExam->isPublished() || now()->gt($lockedExam->end_time)) {
                throw ValidationException::withMessages(['exam' => ['Kỳ thi chưa được phát hành hoặc đã kết thúc.']]);
            }

            // Re-check in case a parallel start() created an in-progress attempt just before lock acquisition
            $concurrentExisting = ExamAttempt::with('exam')
                ->notCancelled()
                ->where('exam_id', $lockedExam->id)
                ->where('student_id', $student->id)
                ->where('status', AttemptStatus::InProgress)
                ->lockForUpdate()
                ->first();

            if ($concurrentExisting && ! $concurrentExisting->shouldAutoSubmitNow()) {
                return $concurrentExisting;
            }

            $attempts = $lockedExam->attempts()->where('student_id', $student->id);
            $pastAttemptsCount = (clone $attempts)->notCancelled()->count();

            if (! $lockedExam->hasRemainingAttempts($pastAttemptsCount)) {
                throw ValidationException::withMessages(['exam' => ["Bạn đã sử dụng hết số lượt làm bài cho phép ({$lockedExam->max_attempts} lượt)."]]);
            }

            $durationSec = $lockedExam->duration_minutes * 60;
            $startedAt = now();
            // Expires at: min(startedAt + duration, exam.end_time)
            $theoreticalEnd = $startedAt->copy()->addSeconds($durationSec);
            $expiresAt = $theoreticalEnd->gt($lockedExam->end_time) ? $lockedExam->end_time->copy() : $theoreticalEnd;

            // Pick question items: array of ['question_id' => int, 'score' => float]
            if ($lockedExam->exam_type === ExamType::Fixed) {
                $items = $lockedExam->examQuestions()
                    ->orderBy('order_index')
                    ->get()
                    ->map(fn ($eq) => ['question_id' => $eq->question_id, 'score' => (float) $eq->score])
                    ->all();
            } else {
                $items = $this->matrixService->pick($lockedExam->matrices()->get()->all(), $lockedExam->teacher_id);
            }

            if (empty($items)) {
                throw ValidationException::withMessages(['exam' => ['Không thể khởi tạo đề thi vì không có câu hỏi nào.']]);
            }

            // Shuffle questions if configured
            if ($lockedExam->shuffle_questions) {
                shuffle($items);
            }

            $attempt = ExamAttempt::create([
                'exam_id' => $lockedExam->id,
                'student_id' => $student->id,
                'attempt_number' => $attempts->max('attempt_number') + 1,
                'started_at' => $startedAt,
                'expires_at' => $expiresAt,
                'is_time_extended' => false,
                'total_questions' => count($items),
                'violation_count' => 0,
                'ip_address' => $ip,
                'status' => AttemptStatus::InProgress,
            ]);

            $snapshots = ExamQuestionSnapshot::freezeForExam($lockedExam->id, array_column($items, 'question_id'));

            // Create attempt_answers with shuffled options and frozen question snapshot in bulk
            $answerRows = [];
            foreach ($items as $index => $item) {
                $qId = (int) $item['question_id'];
                $snap = $snapshots[$qId] ?? null;

                if ($snap && ! empty($snap['options'])) {
                    $optIds = collect($snap['options'])
                        ->sortBy(fn ($o) => [(int) ($o['sort_order'] ?? 0), (int) ($o['id'] ?? 0)])
                        ->pluck('id')
                        ->map(fn ($id) => (int) $id)
                        ->all();
                } else {
                    $optIds = QuestionOption::where('question_id', $qId)
                        ->orderBy('sort_order')
                        ->pluck('id')
                        ->all();
                }

                if ($lockedExam->shuffle_options) {
                    shuffle($optIds);
                }

                $answerRows[] = [
                    'attempt_id' => $attempt->id,
                    'question_id' => $qId,
                    'question_order' => $index + 1,
                    'options_order' => json_encode($optIds),
                    'question_snapshot' => $snap ? json_encode($snap, JSON_UNESCAPED_UNICODE) : null,
                    'selected_option_id' => null,
                    'is_flagged' => 0,
                    'max_score' => (float) $item['score'],
                    'is_correct' => null,
                    'score_earned' => 0.0,
                    'sync_version' => 0,
                    'updated_at' => null,
                ];
            }

            if (! empty($answerRows)) {
                AttemptAnswer::insert($answerRows);
            }

            return $attempt;
        });
    }

    /**
     * Format question paper for the exam room UI.
     * Note: Does NOT include is_correct attribute or explanation!
     */
    public function formatAttemptPaper(ExamAttempt $attempt): array
    {
        $attempt->load(['exam:id,title,exam_code,duration_minutes,max_cheat_warnings,total_score_scale,violation_policy,single_writer', 'answers']);
        if ($attempt->answers->contains(fn ($answer) => empty($answer->question_snapshot))) {
            $attempt->loadMissing('answers.question.options');
        }

        $alphabet = ['A', 'B', 'C', 'D', 'E', 'F'];

        $questions = [];
        foreach ($attempt->answers as $ans) {
            $snap = is_array($ans->question_snapshot) && ! empty($ans->question_snapshot)
                ? $ans->question_snapshot
                : null;
            $question = $snap ? null : $ans->question;
            $optionsOrder = $ans->options_order ?? [];

            if ($snap) {
                $optionsMap = collect($snap['options'] ?? [])->keyBy('id');
                $content = $snap['content'] ?? ($question?->content ?? '');
            } else {
                $optionsMap = $question ? $question->options->keyBy('id') : collect();
                $content = $question?->content ?? '';
            }

            $formattedOptions = [];
            foreach ($optionsOrder as $idx => $optId) {
                if (isset($optionsMap[$optId])) {
                    $opt = $optionsMap[$optId];
                    $formattedOptions[] = [
                        'id' => is_array($opt) ? (int) $opt['id'] : $opt->id,
                        'display_label' => $alphabet[$idx] ?? chr(65 + $idx),
                        'content' => is_array($opt) ? $opt['content'] : $opt->content,
                    ];
                }
            }

            $questions[] = [
                'question_id' => $ans->question_id,
                'question_order' => $ans->question_order,
                'content' => $content,
                'max_score' => $ans->max_score,
                'is_flagged' => (bool) $ans->is_flagged,
                'selected_option_id' => $ans->selected_option_id,
                'sync_version' => (int) ($ans->sync_version ?? 0),
                'has_saved_answer' => $ans->updated_at !== null || $ans->selected_option_id !== null || $ans->is_flagged,
                'options' => $formattedOptions,
            ];
        }

        return [
            'attempt_id' => $attempt->id,
            'attempt_number' => $attempt->attempt_number,
            'exam_title' => $attempt->exam->title,
            'exam_code' => $attempt->exam->exam_code,
            'duration_minutes' => $attempt->exam->duration_minutes,
            'remaining_seconds' => $attempt->remainingSeconds(),
            'status' => $attempt->status->value,
            'server_time' => now()->toISOString(),
            'answers_revision' => $attempt->answers_revision,
            'last_saved_at' => $attempt->answers->max('updated_at')?->toISOString(),
            'violation_policy' => $attempt->exam->violation_policy,
            'single_writer' => $attempt->exam->single_writer,
            'started_at' => $attempt->started_at->toISOString(),
            'expires_at' => $attempt->expires_at->toISOString(),
            'violation_count' => $attempt->violation_count,
            'needs_review' => $attempt->needs_review_at !== null,
            'max_cheat_warnings' => $attempt->exam->max_cheat_warnings,
            'total_questions' => $attempt->total_questions,
            'questions' => $questions,
        ];
    }
}
