<?php

namespace App\Services;

use App\Enums\AttemptStatus;
use App\Enums\ExamType;
use App\Models\AttemptAnswer;
use App\Models\ClassroomMember;
use App\Models\Exam;
use App\Models\ExamAttempt;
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
        // 1. Verify exam status and time window
        if (! $exam->isPublished()) {
            throw ValidationException::withMessages(['exam' => ['Kỳ thi chưa được phát hành hoặc đã bị đóng.']]);
        }

        $now = now();
        if ($now->lt($exam->start_time)) {
            throw ValidationException::withMessages(['exam' => ['Kỳ thi chưa đến thời gian mở ('.$exam->start_time->format('H:i d/m/Y').').']]);
        }
        if ($now->gt($exam->end_time)) {
            throw ValidationException::withMessages(['exam' => ['Kỳ thi đã kết thúc vào lúc '.$exam->end_time->format('H:i d/m/Y').'.']]);
        }

        // 2. Verify classroom membership if assigned to classrooms
        if ($exam->classrooms()->exists()) {
            $hasAccess = ClassroomMember::whereIn('classroom_id', $exam->classrooms()->pluck('classrooms.id'))
                ->where('student_id', $student->id)
                ->where('status', 'approved')
                ->exists();

            if (! $hasAccess) {
                throw ValidationException::withMessages(['exam' => ['Bạn không thuộc danh sách lớp học được giao đề thi này.']]);
            }
        }

        // 3. Check if student currently has an active in_progress attempt (Resume on F5/refresh without re-asking password!)
        $existing = ExamAttempt::where('exam_id', $exam->id)
            ->where('student_id', $student->id)
            ->where('status', AttemptStatus::InProgress)
            ->first();

        if ($existing) {
            // Check if expired
            if ($existing->isExpired()) {
                // Auto grade expired attempt
                app(GradingService::class)->grade($existing, AttemptStatus::AutoSubmitted->value);
            } else {
                return $existing; // Continue existing attempt!
            }
        }

        // 4. Verify password if required for starting a new attempt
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

        // 5. Check maximum attempts limit
        $pastAttemptsCount = ExamAttempt::where('exam_id', $exam->id)
            ->where('student_id', $student->id)
            ->count();

        if ($exam->max_attempts > 0 && $pastAttemptsCount >= $exam->max_attempts) {
            throw ValidationException::withMessages(['exam' => ["Bạn đã sử dụng hết số lượt làm bài cho phép ({$exam->max_attempts} lượt)."]]);
        }

        // 6. Initialize new attempt inside transaction
        return DB::transaction(function () use ($exam, $student, $pastAttemptsCount, $ip) {
            $durationSec = $exam->duration_minutes * 60;
            $startedAt = now();
            // Expires at: min(startedAt + duration, exam.end_time)
            $theoreticalEnd = $startedAt->copy()->addSeconds($durationSec);
            $expiresAt = $theoreticalEnd->gt($exam->end_time) ? $exam->end_time->copy() : $theoreticalEnd;

            // Pick question items: array of ['question_id' => int, 'score' => float]
            if ($exam->exam_type === ExamType::Fixed) {
                $items = $exam->examQuestions()
                    ->orderBy('order_index')
                    ->get()
                    ->map(fn ($eq) => ['question_id' => $eq->question_id, 'score' => (float) $eq->score])
                    ->all();
            } else {
                $items = $this->matrixService->pick($exam->matrices()->get()->all(), $exam->teacher_id);
            }

            if (empty($items)) {
                throw ValidationException::withMessages(['exam' => ['Không thể khởi tạo đề thi vì không có câu hỏi nào.']]);
            }

            // Shuffle questions if configured
            if ($exam->shuffle_questions) {
                shuffle($items);
            }

            $attempt = ExamAttempt::create([
                'exam_id' => $exam->id,
                'student_id' => $student->id,
                'attempt_number' => $pastAttemptsCount + 1,
                'started_at' => $startedAt,
                'expires_at' => $expiresAt,
                'total_questions' => count($items),
                'violation_count' => 0,
                'ip_address' => $ip,
                'status' => AttemptStatus::InProgress,
            ]);

            // Create attempt_answers with shuffled options
            foreach ($items as $index => $item) {
                $qId = $item['question_id'];
                $optIds = QuestionOption::where('question_id', $qId)
                    ->orderBy('sort_order')
                    ->pluck('id')
                    ->all();

                if ($exam->shuffle_options) {
                    shuffle($optIds);
                }

                AttemptAnswer::create([
                    'attempt_id' => $attempt->id,
                    'question_id' => $qId,
                    'question_order' => $index + 1,
                    'options_order' => $optIds,
                    'selected_option_id' => null,
                    'is_flagged' => false,
                    'max_score' => $item['score'],
                    'score_earned' => 0.0,
                ]);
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
        $attempt->load(['exam:id,title,exam_code,duration_minutes,max_cheat_warnings,total_score_scale', 'answers.question.options']);

        $alphabet = ['A', 'B', 'C', 'D', 'E', 'F'];

        $questions = [];
        foreach ($attempt->answers as $ans) {
            $question = $ans->question;
            $optionsOrder = $ans->options_order; // array of option IDs
            $optionsMap = $question->options->keyBy('id');

            $formattedOptions = [];
            foreach ($optionsOrder as $idx => $optId) {
                if (isset($optionsMap[$optId])) {
                    $opt = $optionsMap[$optId];
                    $formattedOptions[] = [
                        'id' => $opt->id,
                        'display_label' => $alphabet[$idx] ?? chr(65 + $idx),
                        'content' => $opt->content,
                    ];
                }
            }

            $questions[] = [
                'question_id' => $question->id,
                'question_order' => $ans->question_order,
                'content' => $question->content,
                'max_score' => $ans->max_score,
                'is_flagged' => (bool) $ans->is_flagged,
                'selected_option_id' => $ans->selected_option_id,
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
            'started_at' => $attempt->started_at->toISOString(),
            'expires_at' => $attempt->expires_at->toISOString(),
            'violation_count' => $attempt->violation_count,
            'max_cheat_warnings' => $attempt->exam->max_cheat_warnings,
            'total_questions' => $attempt->total_questions,
            'questions' => $questions,
        ];
    }
}
