<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\AttemptStatus;
use App\Enums\Difficulty;
use App\Exports\ExamScoresExport;
use App\Http\Controllers\Controller;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ProctorEvent;
use App\Models\Question;
use App\Models\User;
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

        $query = ExamAttempt::with(['student:id,full_name,student_code,email', 'terminalDecision'])
            ->where('exam_id', $exam->id);

        if ($status = $request->input('status')) {
            if ($status === 'cancelled') {
                $query->whereNotNull('cancelled_at');
            } else {
                $query->notCancelled()->where('status', $status);
            }
        }

        if ($search = $request->input('search')) {
            $query->whereHas('student', function ($q) use ($search) {
                $q->where('full_name', 'like', "%{$search}%")
                    ->orWhere('student_code', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $perPage = min(100, max(1, (int) $request->input('per_page', 20)));
        $sort = $request->validate(['sort' => 'nullable|in:ended_at_desc,ended_at_asc'])['sort'] ?? null;

        if ($sort) {
            $direction = $sort === 'ended_at_asc' ? 'asc' : 'desc';
            $query->orderByRaw('COALESCE(cancelled_at, submitted_at) IS NULL')
                ->orderByRaw('COALESCE(cancelled_at, submitted_at) '.$direction);
        } else {
            $query->orderByDesc('total_score')->orderBy('submitted_at');
        }
        $attempts = $query->orderByDesc('id')->paginate($perPage);

        $attempts->getCollection()->each(function ($attempt) {
            $attempt->intervention = $attempt->interventionReceipt();
            $attempt->unsetRelation('terminalDecision');
        });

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
        $result['proctor_events'] = $attempt->proctorEvents()->orderBy('id')->get();
        $result['needs_review_at'] = $attempt->needs_review_at;

        return response()->json($result);
    }

    public function addTime(Request $request, int $examId, int $attemptId): JsonResponse
    {
        $exam = Exam::findOrFail($examId);
        $this->authorizeExamAccess($request, $exam);

        $validated = $request->validate([
            'minutes' => 'required|integer|min:1|max:60',
            'request_id' => 'nullable|uuid',
        ]);

        return DB::transaction(function () use ($examId, $attemptId, $validated, $request) {
            $lockedExam = Exam::whereKey($examId)->sharedLock()->firstOrFail();
            if ($lockedExam->status === 'closed') {
                return response()->json(['message' => 'Không thể cộng thêm giờ khi kỳ thi đã đóng.'], 422);
            }

            $attempt = ExamAttempt::where('exam_id', $examId)->lockForUpdate()->findOrFail($attemptId);

            if ($this->wasApplied($attempt, $request, 'time_added')) {
                return response()->json(['message' => 'Đã cộng giờ trước đó.', 'remaining_seconds' => $attempt->remainingSeconds()]);
            }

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
            ProctorEvent::create(['attempt_id' => $attemptId, 'actor_id' => $request->user()->id, 'type' => 'time_added', 'request_id' => $request->input('request_id'), 'public_message' => 'Được cộng '.$validated['minutes'].' phút.', 'details' => '+'.$validated['minutes'].' phút']);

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

        $request->validate(['reason' => ($exam->violation_policy === 'proctor_review' ? 'required' : 'nullable').'|string|max:2000', 'request_id' => 'nullable|uuid']);

        return $this->applyDecision($request, $examId, $attemptId, $request->boolean('as_violated') ? 'suspended' : 'collected', false);
    }

    public function proctorDecision(Request $request, int $examId, int $attemptId): JsonResponse
    {
        $this->authorizeExamAccess($request, Exam::findOrFail($examId));
        $input = $request->validate([
            'action' => 'required|in:continue,collect,collected,suspended,reminder,approve_transfer,reject_transfer',
            'reason' => 'required|string|max:2000',
            'request_id' => 'required_if:action,reminder|nullable|uuid',
        ]);

        // The historical collect command always ended the attempt as violated.
        return $this->applyDecision($request, $examId, $attemptId, $input['action'] === 'collect' ? 'suspended' : $input['action'], in_array($input['action'], ['reminder', 'collected', 'suspended'], true) || ($request->filled('request_id') && $input['action'] !== 'collect'));
    }

    private function wasApplied(ExamAttempt $attempt, Request $request, string $action): bool
    {
        if (! $request->filled('request_id')) {
            return false;
        }
        $event = $attempt->proctorEvents()->where('request_id', $request->input('request_id'))->first();
        if ($event) {
            $details = $action === 'time_added' ? '+'.$request->integer('minutes').' phút' : $request->input('reason');
            abort_unless(
                $event->actor_id === $request->user()->id && $event->type === $action && $event->details === $details,
                409, 'Mã yêu cầu đã được sử dụng. Hãy mở lại thao tác để gửi nội dung mới.'
            );
        }

        return $event !== null;
    }

    private function applyDecision(Request $request, int $examId, int $attemptId, string $action, bool $public): JsonResponse
    {
        return DB::transaction(function () use ($request, $examId, $attemptId, $action, $public) {
            $exam = Exam::whereKey($examId)->sharedLock()->firstOrFail();
            $attempt = $exam->attempts()->lockForUpdate()->findOrFail($attemptId)->setRelation('exam', $exam);
            if (! $this->wasApplied($attempt, $request, $action)) {
                abort_unless($attempt->isInProgress() && ! $attempt->shouldAutoSubmitNow(), 422, 'Lượt thi đã kết thúc.');
                if (in_array($action, ['approve_transfer', 'reject_transfer'], true)) {
                    abort_unless($attempt->pending_session_hash !== null, 422, 'Không có yêu cầu chuyển máy.');
                    if ($action === 'approve_transfer') {
                        $attempt->write_session_hash = $attempt->pending_session_hash;
                    }
                    $attempt->pending_session_hash = null;
                    $attempt->save();
                } elseif ($action === 'continue') {
                    abort_unless($attempt->needs_review_at, 422, 'Lượt thi không chờ xem xét.');
                    $attempt->update(['needs_review_at' => null]);
                } elseif (in_array($action, ['collected', 'suspended'], true)) {
                    $attempt = $this->gradingService->grade($attempt, $action === 'collected' ? AttemptStatus::Submitted->value : AttemptStatus::Violated->value);
                }
                ProctorEvent::create([
                    'attempt_id' => $attemptId, 'actor_id' => $request->user()->id, 'type' => $action,
                    'request_id' => $request->input('request_id'), 'details' => $request->input('reason'),
                    'public_message' => $public ? $request->input('reason') : null,
                ]);
            }

            return response()->json(['message' => 'Đã ghi nhận quyết định của giám thị.', 'attempt' => $attempt, 'server_time' => now()->toISOString()]);
        });
    }

    public function resetAttempt(Request $request, int $examId, int $attemptId): JsonResponse
    {
        $exam = Exam::findOrFail($examId);
        $this->authorizeExamAccess($request, $exam);

        $source = $exam->attempts()->findOrFail($attemptId);
        $attempt = DB::transaction(function () use ($examId, $source, $request) {
            $exam = Exam::whereKey($examId)->sharedLock()->firstOrFail();
            // Match AttemptService::start so quota checks and cancellations are serialized.
            User::whereKey($source->student_id)->lockForUpdate()->firstOrFail();
            $attempt = $exam->attempts()->lockForUpdate()->findOrFail($source->id);
            if (! $attempt->isCancelled()) {
                $attempt->update([
                    'cancelled_at' => now(),
                    'needs_review_at' => null,
                    'pending_session_hash' => null,
                ]);
                ProctorEvent::create([
                    'attempt_id' => $attempt->id,
                    'actor_id' => $request->user()->id,
                    'type' => 'cancelled',
                ]);
            }

            return $attempt;
        });

        return response()->json([
            'message' => 'Đã hủy lượt thi. Thí sinh có thể làm lại khi kỳ thi còn mở và đủ điều kiện.',
            'cancelled_at' => $attempt->cancelled_at->toISOString(),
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

        if ($request->integer('version') === 2) {
            $events = ProctorEvent::query()
                ->join('exam_attempts', 'exam_attempts.id', '=', 'proctor_events.attempt_id')
                ->join('users as student', 'student.id', '=', 'exam_attempts.student_id')
                ->leftJoin('users as actor', 'actor.id', '=', 'proctor_events.actor_id')
                ->where('exam_attempts.exam_id', $exam->id)
                ->orderByDesc('proctor_events.id')->limit(50)
                ->get(['proctor_events.*', 'student.full_name', 'actor.full_name as actor_name']);
            $finished = $exam->attempts()->notCancelled()->where('status', '!=', AttemptStatus::InProgress);

            return response()->json([
                'attempts' => $live,
                'events' => $events,
                'completed_students_count' => (clone $finished)->distinct()->count('student_id'),
                'completed_attempts_count' => $finished->count(),
                'server_time' => now()->toISOString(),
                'exam_closed_at' => $exam->closed_at?->toISOString(),
            ])->header('Cache-Control', 'no-store');
        }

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
