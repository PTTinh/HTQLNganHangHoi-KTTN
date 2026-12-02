<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\AttemptStatus;
use App\Enums\Difficulty;
use App\Exports\ExamScoresExport;
use App\Http\Controllers\Controller;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Services\GradingService;
use App\Services\StatisticsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ExamReportController extends Controller
{
    public function __construct(
        protected StatisticsService $statsService,
        protected GradingService $gradingService
    ) {}

    private function authorizeExamAccess(Request $request, Exam $exam): void
    {
        if ($request->user()->isTeacher() && $exam->teacher_id !== $request->user()->id) {
            abort(403, 'Bạn chỉ có quyền xem báo cáo kỳ thi do chính mình phụ trách.');
        }
    }

    public function overview(Request $request, int $id): JsonResponse
    {
        $exam = Exam::with(['subject:id,code,name', 'classrooms:id,name'])->findOrFail($id);
        $this->authorizeExamAccess($request, $exam);
        $overview = $this->statsService->getOverview($exam);

        return response()->json([
            'exam' => $exam,
            'overview' => $overview,
        ]);
    }

    public function distribution(Request $request, int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $this->authorizeExamAccess($request, $exam);
        $distribution = $this->statsService->getScoreDistribution($exam);

        return response()->json($distribution);
    }

    public function itemAnalysis(Request $request, int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $this->authorizeExamAccess($request, $exam);
        $items = $this->statsService->getItemAnalysis($exam);

        return response()->json($items);
    }

    public function attempts(Request $request, int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $this->authorizeExamAccess($request, $exam);

        $query = ExamAttempt::with(['student:id,full_name,student_code,email'])
            ->where('exam_id', $exam->id);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = $request->input('search')) {
            $query->whereHas('student', function ($q) use ($search) {
                $q->where('full_name', 'like', "%{$search}%")
                    ->orWhere('student_code', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $perPage = min(100, max(1, (int) $request->input('per_page', 20)));

        $attempts = $query->orderBy('total_score', 'desc')
            ->orderBy('submitted_at')
            ->orderBy('id', 'desc')
            ->paginate($perPage);

        return response()->json($attempts);
    }

    public function attemptDetail(Request $request, int $examId, int $attemptId): JsonResponse
    {
        $exam = Exam::findOrFail($examId);
        $this->authorizeExamAccess($request, $exam);

        $attempt = ExamAttempt::with(['student:id,full_name,student_code,email', 'cheatLogs', 'answers.question.options', 'exam'])
            ->where('exam_id', $examId)
            ->findOrFail($attemptId);

        $result = $this->gradingService->formatReviewResult($attempt, true);
        $result['student'] = $attempt->student;
        $result['cheat_logs'] = $attempt->cheatLogs;

        return response()->json($result);
    }

    public function addTime(Request $request, int $examId, int $attemptId): JsonResponse
    {
        $exam = Exam::findOrFail($examId);
        $this->authorizeExamAccess($request, $exam);

        $validated = $request->validate([
            'minutes' => 'required|integer|min:1|max:60',
        ]);

        return DB::transaction(function () use ($examId, $attemptId, $validated) {
            $lockedExam = Exam::whereKey($examId)->lockForUpdate()->firstOrFail();
            if ($lockedExam->status === 'closed') {
                return response()->json(['message' => 'Không thể cộng thêm giờ khi kỳ thi đã đóng.'], 422);
            }

            $attempt = ExamAttempt::where('exam_id', $examId)->lockForUpdate()->findOrFail($attemptId);

            if (! $attempt->isInProgress()) {
                return response()->json(['message' => 'Lượt thi không còn trong trạng thái đang làm bài.'], 422);
            }

            $attempt->setRelation('exam', $lockedExam);
            if ($attempt->isPastGracePeriod()
                || ($lockedExam->isClosed() && ! $attempt->is_time_extended && $attempt->expires_at->lte(now()))) {
                return response()->json(['message' => 'Lượt thi đã hết hạn và không thể cộng thêm giờ.'], 422);
            }

            $baseTime = $attempt->expires_at->gt(now()) ? $attempt->expires_at : now();
            $attempt->update([
                'expires_at' => $baseTime->copy()->addMinutes((int) $validated['minutes']),
                'is_time_extended' => true,
            ]);

            return response()->json([
                'message' => "Đã cộng thêm {$validated['minutes']} phút cho thí sinh.",
                'remaining_seconds' => $attempt->remainingSeconds(),
            ]);
        });
    }

    public function forceSubmit(Request $request, int $examId, int $attemptId): JsonResponse
    {
        $exam = Exam::findOrFail($examId);
        $this->authorizeExamAccess($request, $exam);

        $attempt = ExamAttempt::where('exam_id', $examId)->findOrFail($attemptId);

        if (! $attempt->isInProgress()) {
            return response()->json(['message' => 'Lượt thi đã được nộp trước đó.'], 422);
        }

        $status = $request->boolean('as_violated')
            ? AttemptStatus::Violated->value
            : AttemptStatus::Submitted->value;

        $graded = $this->gradingService->grade($attempt, $status);

        return response()->json([
            'message' => 'Đã thu bài cưỡng chế và chấm điểm thành công.',
            'attempt' => $graded,
        ]);
    }

    /**
     * Cancel a faulty attempt so the student can retake the exam (attempt answers & cheat logs cascade).
     */
    public function resetAttempt(Request $request, int $examId, int $attemptId): JsonResponse
    {
        $exam = Exam::findOrFail($examId);
        $this->authorizeExamAccess($request, $exam);

        $attempt = ExamAttempt::with('student:id,full_name')->where('exam_id', $examId)->findOrFail($attemptId);
        $studentName = $attempt->student?->full_name ?? 'thí sinh';

        DB::transaction(function () use ($attempt) {
            $attempt->delete();

            // Renumber the student's remaining attempts so attempt_number stays sequential
            ExamAttempt::where('exam_id', $attempt->exam_id)
                ->where('student_id', $attempt->student_id)
                ->orderBy('attempt_number')
                ->get()
                ->each(function ($a, $idx) {
                    if ($a->attempt_number !== $idx + 1) {
                        $a->update(['attempt_number' => $idx + 1]);
                    }
                });
        });

        return response()->json([
            'message' => "Đã hủy lượt thi của {$studentName}. Thí sinh có thể vào thi lại.",
        ]);
    }

    /**
     * Push the empirical difficulty index p from Item Analysis back into the question bank's Bloom level.
     * p ≥ 0.85 → remember, 0.60–0.85 → understand, 0.35–0.60 → apply, < 0.35 → high_apply.
     */
    public function syncDifficulty(Request $request, int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $this->authorizeExamAccess($request, $exam);

        $validated = $request->validate([
            'question_ids' => 'nullable|array',
            'question_ids.*' => 'integer',
            'min_attempts' => 'nullable|integer|min:1|max:1000',
        ]);

        $minAttempts = (int) ($validated['min_attempts'] ?? 5);
        $onlyIds = ! empty($validated['question_ids']) ? array_map('intval', $validated['question_ids']) : null;
        $items = $this->statsService->getItemAnalysis($exam);
        $user = $request->user();

        $updated = [];
        $skipped = 0;

        foreach ($items as $item) {
            if ($onlyIds !== null && ! in_array((int) $item['question_id'], $onlyIds, true)) {
                continue;
            }
            if ($item['attempt_count'] < $minAttempts) {
                $skipped++;

                continue;
            }

            $p = (float) $item['difficulty_p'];
            $newLevel = match (true) {
                $p >= 0.85 => Difficulty::Remember,
                $p >= 0.60 => Difficulty::Understand,
                $p >= 0.35 => Difficulty::Apply,
                default => Difficulty::HighApply,
            };

            $question = Question::find($item['question_id']);
            if (! $question || ($user->isTeacher() && $question->created_by !== $user->id)) {
                $skipped++;

                continue;
            }

            if ($question->difficulty !== $newLevel) {
                $updated[] = [
                    'question_id' => $question->id,
                    'from' => $question->difficulty->value,
                    'to' => $newLevel->value,
                    'difficulty_p' => $p,
                ];
                $question->update(['difficulty' => $newLevel]);
            }
        }

        return response()->json([
            'message' => count($updated) > 0
                ? 'Đã đồng bộ độ khó thực tế cho '.count($updated).' câu hỏi.'
                : 'Không có câu hỏi nào cần thay đổi mức độ.',
            'updated' => $updated,
            'skipped_count' => $skipped,
        ]);
    }

    public function monitor(Request $request, int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $this->authorizeExamAccess($request, $exam);
        $live = $this->statsService->getMonitorData($exam);

        return response()->json($live);
    }

    public function export(Request $request, int $id): BinaryFileResponse
    {
        $exam = Exam::findOrFail($id);
        $this->authorizeExamAccess($request, $exam);
        $fileName = 'Bang_Diem_'.str_replace(' ', '_', $exam->exam_code).'_'.date('Ymd_His').'.xlsx';

        return Excel::download(new ExamScoresExport($exam), $fileName);
    }
}
