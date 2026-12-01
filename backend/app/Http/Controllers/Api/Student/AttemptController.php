<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\AttemptStatus;
use App\Enums\ViolationType;
use App\Http\Controllers\Controller;
use App\Models\CheatLog;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\QuestionFeedback;
use App\Models\SystemSetting;
use App\Services\AttemptService;
use App\Services\GradingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AttemptController extends Controller
{
    public function __construct(
        protected AttemptService $attemptService,
        protected GradingService $gradingService
    ) {}

    public function start(Request $request, int $examId): JsonResponse
    {
        $exam = Exam::findOrFail($examId);
        $student = $request->user();
        $password = $request->input('access_password');
        $ip = $request->ip();

        $attempt = $this->attemptService->start($exam, $student, $password, $ip);

        $paper = $this->attemptService->formatAttemptPaper($attempt);

        return response()->json($paper);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::with('exam')->findOrFail($id);

        if ($attempt->student_id !== $request->user()->id && ! $request->user()->isTeacher() && ! $request->user()->isAdmin()) {
            return response()->json(['message' => 'Bạn không có quyền truy cập lượt thi này.'], 403);
        }

        if ($attempt->isInProgress()) {
            if ($attempt->isExamClosedForAttempt() || now()->gt($attempt->expires_at->copy()->addSeconds((int) SystemSetting::getValue('grace_period_seconds', config('exam.default_grace_period_seconds', 10))))) {
                $attempt = $this->gradingService->grade($attempt, AttemptStatus::AutoSubmitted->value);

                return response()->json($this->gradingService->formatReviewResult($attempt));
            }

            return response()->json($this->attemptService->formatAttemptPaper($attempt));
        }

        return response()->json($this->gradingService->formatReviewResult($attempt));
    }

    public function syncAnswers(Request $request, int $id): JsonResponse
    {
        return DB::transaction(function () use ($request, $id) {
            $attempt = ExamAttempt::with('exam')->findOrFail($id);
            Exam::whereKey($attempt->exam_id)->lockForUpdate()->firstOrFail();
            $attempt = ExamAttempt::with('exam')->whereKey($id)->lockForUpdate()->firstOrFail();

            if ($attempt->student_id !== $request->user()->id) {
                return response()->json(['message' => 'Bạn không sở hữu lượt thi này.'], 403);
            }

            if (! $attempt->isInProgress() || $attempt->isExamClosedForAttempt()) {
                return response()->json(['message' => 'Lượt thi đã kết thúc hoặc đã nộp bài.'], 422);
            }

            // Allow a configurable grace period (System Settings) past expires_at
            $graceSeconds = (int) SystemSetting::getValue('grace_period_seconds', config('exam.default_grace_period_seconds', 10));
            if (now()->gt($attempt->expires_at->copy()->addSeconds($graceSeconds))) {
                $this->gradingService->grade($attempt, AttemptStatus::AutoSubmitted->value);

                return response()->json(['message' => 'Hết thời gian làm bài.', 'is_expired' => true], 422);
            }

            $validated = $request->validate([
                'answers' => 'required|array',
                'answers.*.question_id' => 'required|integer',
                'answers.*.selected_option_id' => 'nullable|integer',
                'answers.*.is_flagged' => 'nullable|boolean',
            ]);

            $answersMap = $attempt->answers->keyBy('question_id');
            $syncedCount = 0;

            foreach ($validated['answers'] as $item) {
                $qId = (int) $item['question_id'];
                if (! isset($answersMap[$qId])) {
                    continue;
                }

                $attemptAns = $answersMap[$qId];
                $selectedOptId = ! empty($item['selected_option_id']) ? (int) $item['selected_option_id'] : null;

                // Security check: verify selected option is in the question's options_order
                if ($selectedOptId !== null && ! in_array($selectedOptId, $attemptAns->options_order, true)) {
                    continue;
                }

                $attemptAns->update([
                    'selected_option_id' => $selectedOptId,
                    'is_flagged' => ! empty($item['is_flagged']),
                    'updated_at' => now(),
                ]);

                $syncedCount++;
            }

            return response()->json([
                'message' => 'Đã lưu đáp án thành công.',
                'synced_count' => $syncedCount,
                'remaining_seconds' => $attempt->remainingSeconds(),
            ]);
        });
    }

    public function cheatLog(Request $request, int $id): JsonResponse
    {
        return DB::transaction(function () use ($request, $id) {
            $attempt = ExamAttempt::with('exam')->findOrFail($id);
            Exam::whereKey($attempt->exam_id)->lockForUpdate()->firstOrFail();
            $attempt = ExamAttempt::with('exam')->whereKey($id)->lockForUpdate()->firstOrFail();

            if ($attempt->student_id !== $request->user()->id) {
                return response()->json(['message' => 'Bạn không sở hữu lượt thi này.'], 403);
            }

            if (! $attempt->isInProgress() || $attempt->isExamClosedForAttempt()) {
                return response()->json(['message' => 'Lượt thi đã kết thúc.'], 422);
            }

            $validated = $request->validate([
                'violation_type' => ['required', Rule::enum(ViolationType::class)],
                'details' => 'nullable|string|max:255',
            ]);

            CheatLog::create([
                'attempt_id' => $attempt->id,
                'violation_type' => $validated['violation_type'],
                'details' => $validated['details'] ?? null,
                'detected_at' => now(),
            ]);

            $attempt->increment('violation_count');
            $attempt->refresh();

            $maxWarnings = $attempt->exam->max_cheat_warnings;
            $isViolated = ($attempt->violation_count >= $maxWarnings);

            if ($isViolated) {
                $this->gradingService->grade($attempt, AttemptStatus::Violated->value);

                return response()->json([
                    'message' => "Bạn đã vi phạm quy chế thi vượt quá {$maxWarnings} lần. Bài thi đã bị hệ thống tự động đình chỉ và thu hồi.",
                    'violation_count' => $attempt->violation_count,
                    'max_cheat_warnings' => $maxWarnings,
                    'force_submitted' => true,
                ], 403);
            }

            return response()->json([
                'message' => "Cảnh báo vi phạm quy chế thi lần {$attempt->violation_count}/{$maxWarnings}.",
                'violation_count' => $attempt->violation_count,
                'max_cheat_warnings' => $maxWarnings,
                'force_submitted' => false,
            ]);
        });
    }

    public function submit(Request $request, int $id): JsonResponse
    {
        return DB::transaction(function () use ($request, $id) {
            $attempt = ExamAttempt::with('exam')->findOrFail($id);
            Exam::whereKey($attempt->exam_id)->lockForUpdate()->firstOrFail();
            $attempt = ExamAttempt::with('exam')->whereKey($id)->lockForUpdate()->firstOrFail();

            if ($attempt->student_id !== $request->user()->id) {
                return response()->json(['message' => 'Bạn không sở hữu lượt thi này.'], 403);
            }

            if (! $attempt->isInProgress()) {
                return response()->json($this->gradingService->formatReviewResult($attempt));
            }

            $graceSeconds = (int) SystemSetting::getValue('grace_period_seconds', config('exam.default_grace_period_seconds', 10));
            if ($attempt->isExamClosedForAttempt() || now()->gt($attempt->expires_at->copy()->addSeconds($graceSeconds))) {
                $gradedAttempt = $this->gradingService->grade($attempt, AttemptStatus::AutoSubmitted->value);
            } else {
                $validated = $request->validate([
                    'answers' => 'sometimes|array',
                    'answers.*.question_id' => 'required|integer',
                    'answers.*.selected_option_id' => 'nullable|integer',
                    'answers.*.is_flagged' => 'nullable|boolean',
                ]);
                $gradedAttempt = $this->gradingService->grade($attempt, AttemptStatus::Submitted->value, $validated['answers'] ?? []);
            }

            $result = $this->gradingService->formatReviewResult($gradedAttempt);

            return response()->json([
                'message' => 'Nộp bài thi thành công.',
                'result' => $result,
            ]);
        });
    }

    public function result(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::with('exam')->findOrFail($id);

        if ($attempt->student_id !== $request->user()->id && ! $request->user()->isTeacher() && ! $request->user()->isAdmin()) {
            return response()->json(['message' => 'Bạn không có quyền xem kết quả này.'], 403);
        }

        if ($attempt->isInProgress() && ($attempt->isExamClosedForAttempt() || now()->gt($attempt->expires_at))) {
            $attempt = $this->gradingService->grade($attempt, AttemptStatus::AutoSubmitted->value);
        }
        if ($attempt->isInProgress()) {
            return response()->json(['message' => 'Bài thi đang trong quá trình làm bài, vui lòng nộp bài trước khi xem kết quả.'], 422);
        }

        return response()->json($this->gradingService->formatReviewResult($attempt));
    }

    public function reportQuestion(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::with('exam')->findOrFail($id);

        if ($attempt->student_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không sở hữu lượt thi này.'], 403);
        }

        $validated = $request->validate([
            'question_id' => 'required|exists:questions,id',
            'content' => 'required|string|max:1000',
        ]);

        if (! $attempt->answers()->where('question_id', $validated['question_id'])->exists()) {
            return response()->json(['message' => 'Câu hỏi không thuộc lượt thi này.'], 422);
        }

        $feedback = QuestionFeedback::create([
            'question_id' => $validated['question_id'],
            'student_id' => $request->user()->id,
            'attempt_id' => $attempt->id,
            'exam_id' => $attempt->exam_id,
            'content' => $validated['content'],
            'status' => 'pending',
        ]);

        return response()->json([
            'message' => 'Đã gửi phản hồi / báo lỗi câu hỏi cho giáo viên thành công.',
            'feedback' => $feedback,
        ], 201);
    }
}
