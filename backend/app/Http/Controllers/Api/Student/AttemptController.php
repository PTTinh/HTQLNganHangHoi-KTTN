<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\AttemptStatus;
use App\Enums\ViolationType;
use App\Http\Controllers\Controller;
use App\Models\CheatLog;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ProctorEvent;
use App\Models\QuestionFeedback;
use App\Services\AttemptService;
use App\Services\AttemptSessionService;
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

    public function rules(Request $request, int $id): JsonResponse
    {
        $exam = Exam::where('status', 'published')->find($id);
        abort_unless($exam, 404, 'Kỳ thi không tồn tại hoặc không còn mở.');
        abort_unless($exam->isAvailableToStudent($request->user()->id), 403, 'Bạn không thuộc lớp được giao đề thi.');

        return response()->json($exam->only(['title', 'max_cheat_warnings', 'violation_policy']));
    }

    public function start(Request $request, int $examId): JsonResponse
    {
        $exam = Exam::findOrFail($examId);
        if ($exam->single_writer) {
            $request->validate(['write_session_id' => 'required|uuid']);
        }
        $student = $request->user();
        $password = $request->input('access_password');
        $ip = $request->ip();

        $attempt = $this->attemptService->start($exam, $student, $password, $ip);

        $attempt = app(AttemptSessionService::class)->claim($attempt, $request);
        if ($attempt->isCancelled()) {
            return $this->cancelledResponse($attempt);
        }
        $paper = $this->attemptService->formatAttemptPaper($attempt);

        return response()->json($paper);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::with('exam')->findOrFail($id);

        if ($attempt->student_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không có quyền truy cập lượt thi này.'], 403);
        }

        if ($attempt->isInProgress() && $attempt->shouldAutoSubmitNow()) {
            $attempt = $this->gradingService->autoSubmitIfDue($attempt);
        }

        return response()->json($attempt->isInProgress()
            ? $this->attemptService->formatAttemptPaper($attempt)
            : $this->gradingService->formatReviewResult($attempt));
    }

    public function syncAnswers(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::findOrFail($id);

        return DB::transaction(function () use ($request, $attempt) {
            $attempt = $this->lockAttemptWithExam($attempt);

            if ($attempt->student_id !== $request->user()->id) {
                return response()->json(['message' => 'Bạn không sở hữu lượt thi này.'], 403);
            }

            if ($attempt->isCancelled()) {
                return $this->cancelledResponse($attempt);
            }

            if (! $attempt->isInProgress() || $attempt->isExamClosedForAttempt()) {
                return response()->json(['message' => 'Lượt thi đã kết thúc hoặc đã nộp bài.'], 422);
            }

            // Allow a configurable grace period (System Settings) past expires_at
            if ($attempt->isPastGracePeriod()) {
                $this->gradingService->grade($attempt, AttemptStatus::AutoSubmitted->value);

                return response()->json(['message' => 'Hết thời gian làm bài.', 'is_expired' => true], 422);
            }

            $validated = $request->validate([
                'answers' => 'required|array|max:500',
                'answers.*.question_id' => 'required|integer|distinct',
                'answers.*.selected_option_id' => 'nullable|integer',
                'answers.*.is_flagged' => 'nullable|boolean',
                'answers.*.base_version' => ($attempt->exam->single_writer ? 'required' : 'nullable').'|integer|min:0',
            ]);

            app(AttemptSessionService::class)->check($attempt, $request);
            $answersMap = $attempt->answers()->whereIn('question_id', array_column($validated['answers'], 'question_id'))->get()->keyBy('question_id');
            $syncedCount = 0;
            $syncedVersions = [];
            $conflicts = [];

            foreach ($validated['answers'] as $item) {
                $qId = (int) $item['question_id'];
                if (! isset($answersMap[$qId])) {
                    continue;
                }

                $attemptAns = $answersMap[$qId];
                $selectedOptId = isset($item['selected_option_id']) ? (int) $item['selected_option_id'] : null;

                // Security check: verify selected option is in the question's options_order
                if (! $attemptAns->acceptsOption($selectedOptId)) {
                    continue;
                }

                if ($attemptAns->conflictsWith($item)) {
                    $conflicts[] = $attemptAns->syncState();

                    continue;
                }

                $newFlag = (bool) ($item['is_flagged'] ?? $attemptAns->is_flagged);
                $changed = ($attemptAns->selected_option_id !== $selectedOptId) || ((bool) $attemptAns->is_flagged !== $newFlag);
                $nextVersion = (int) $attemptAns->sync_version + ($changed ? 1 : 0);

                $attemptAns->update([
                    'selected_option_id' => $selectedOptId,
                    'is_flagged' => $newFlag,
                    'sync_version' => $nextVersion,
                    'updated_at' => now(),
                ]);

                $syncedVersions[$qId] = $nextVersion;
                $syncedCount++;
            }

            $attempt->update(['answers_revision' => $attempt->answers_revision + ($syncedCount > 0 ? 1 : 0), 'last_seen_at' => now()]);

            return response()->json([
                'server_time' => now()->toISOString(),
                'saved_at' => $syncedCount > 0 ? now()->toISOString() : null,
                'answers_revision' => $attempt->answers_revision,
                'message' => 'Đã lưu đáp án thành công.',
                'synced_count' => $syncedCount,
                'versions' => $syncedVersions,
                'conflicts' => $conflicts,
                'remaining_seconds' => $attempt->remainingSeconds(),
            ]);
        });
    }

    public function cheatLog(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::findOrFail($id);

        return DB::transaction(function () use ($request, $attempt) {
            $attempt = $this->lockAttemptWithExam($attempt);

            if ($attempt->student_id !== $request->user()->id) {
                return response()->json(['message' => 'Bạn không sở hữu lượt thi này.'], 403);
            }

            if ($attempt->isCancelled()) {
                return $this->cancelledResponse($attempt);
            }

            if (! $attempt->isInProgress() || $attempt->isExamClosedForAttempt()) {
                return response()->json(['message' => 'Lượt thi đã kết thúc.'], 422);
            }

            app(AttemptSessionService::class)->check($attempt, $request);
            if ($attempt->shouldAutoSubmitNow()) {
                $this->gradingService->grade($attempt, AttemptStatus::AutoSubmitted->value);

                return response()->json(['message' => 'Lượt thi đã hết thời gian.', 'is_expired' => true], 422);
            }
            $validated = $request->validate([
                'event_id' => ($attempt->exam->violation_policy === 'proctor_review' ? 'required' : 'nullable').'|uuid',
                'client_detected_at' => 'nullable|date',
                'violation_type' => ['required', Rule::enum(ViolationType::class)],
                'details' => 'nullable|string|max:255',
            ]);

            if (isset($validated['event_id']) && $attempt->cheatLogs()->where('event_id', $validated['event_id'])->exists()) {
                return response()->json([
                    'violation_count' => $attempt->violation_count,
                    'needs_review' => $attempt->needs_review_at !== null,
                    'force_submitted' => false,
                    'duplicate' => true,
                ]);
            }
            $counted = ViolationType::from($validated['violation_type'])->countsTowardsThreshold();
            CheatLog::create([
                'counted' => $counted,
                'event_id' => $validated['event_id'] ?? null,
                'client_detected_at' => $validated['client_detected_at'] ?? null,
                'attempt_id' => $attempt->id,
                'violation_type' => $validated['violation_type'],
                'details' => $validated['details'] ?? null,
                'detected_at' => now(),
            ]);

            if (! $counted) {
                return response()->json([
                    'counted' => false, 'violation_count' => $attempt->violation_count,
                    'needs_review' => $attempt->needs_review_at !== null, 'force_submitted' => false,
                ]);
            }
            $attempt->increment('violation_count');
            $attempt->refresh();

            $maxWarnings = $attempt->exam->max_cheat_warnings;
            $isViolated = ($attempt->violation_count >= $maxWarnings);

            if ($isViolated && $attempt->exam->violation_policy === 'proctor_review') {
                if (! $attempt->needs_review_at) {
                    $attempt->update(['needs_review_at' => now()]);
                    ProctorEvent::create(['attempt_id' => $attempt->id, 'type' => 'needs_review', 'details' => 'Đạt ngưỡng cảnh báo; chờ giám thị xem xét.']);
                }

                return response()->json([
                    'message' => 'Đã gửi cảnh báo tới giám thị. Bạn tiếp tục làm bài và có thể gửi giải trình.',
                    'violation_count' => $attempt->violation_count,
                    'needs_review' => true,
                    'force_submitted' => false,
                ]);
            }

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
        $attempt = ExamAttempt::findOrFail($id);

        return DB::transaction(function () use ($request, $attempt) {
            $attempt = $this->lockAttemptWithExam($attempt);

            if ($attempt->student_id !== $request->user()->id) {
                return response()->json(['message' => 'Bạn không sở hữu lượt thi này.'], 403);
            }

            if ($attempt->isCancelled()) {
                return $this->cancelledResponse($attempt);
            }

            if (! $attempt->isInProgress()) {
                return response()->json($this->gradingService->formatReviewResult($attempt) + ['accepted_final_answers' => false]);
            }

            app(AttemptSessionService::class)->check($attempt, $request);
            $acceptedFinalAnswers = false;
            if ($attempt->shouldAutoSubmitNow()) {
                $gradedAttempt = $this->gradingService->grade($attempt, AttemptStatus::AutoSubmitted->value);
            } else {
                $validated = $request->validate([
                    'answers' => 'sometimes|array|max:500',
                    'answers.*.question_id' => 'required|integer|distinct',
                    'answers.*.selected_option_id' => 'nullable|integer',
                    'answers.*.is_flagged' => 'nullable|boolean',
                    'answers.*.base_version' => ($attempt->exam->single_writer ? 'required' : 'nullable').'|integer|min:0',
                ]);
                $finalAnswers = $validated['answers'] ?? [];
                $acceptedFinalAnswers = true;
                if ($finalAnswers !== []) {
                    $inputs = collect($finalAnswers)->keyBy('question_id');
                    $known = $attempt->answers()->whereIn('question_id', $inputs->keys())->get();
                    $acceptedFinalAnswers = $known->count() === $inputs->count()
                        && $known->every(fn ($answer) => $answer->acceptsOption($inputs[$answer->question_id]['selected_option_id'] ?? null));
                    $conflicts = $known->filter(fn ($answer) => $answer->conflictsWith($inputs[$answer->question_id]))
                        ->map->syncState()->values();

                    if ($conflicts->isNotEmpty()) {
                        return response()->json([
                            'message' => 'Một số đáp án đã thay đổi trên máy chủ. Vui lòng kiểm tra lại trước khi nộp.',
                            'conflicts' => $conflicts,
                        ], 409);
                    }
                }

                $gradedAttempt = $this->gradingService->grade($attempt, AttemptStatus::Submitted->value, $finalAnswers);
            }

            $result = $this->gradingService->formatReviewResult($gradedAttempt);

            return response()->json([
                'message' => 'Đã ghi nhận kết quả lượt thi.',
                'accepted_final_answers' => $acceptedFinalAnswers,
                'result' => $result,
            ]);
        });
    }

    public function result(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::with('exam')->find($id);
        if (! $attempt) {
            return response()->json(['message' => 'Không tìm thấy lượt thi này.'], 404);
        }
        if ($attempt->student_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không có quyền xem kết quả này.'], 403);
        }

        if ($attempt->isInProgress() && $attempt->shouldAutoSubmitNow()) {
            $attempt = $this->gradingService->autoSubmitIfDue($attempt);
        }
        if ($attempt->isInProgress()) {
            return response()->json(['message' => 'Bài thi đang trong quá trình làm bài, vui lòng nộp bài trước khi xem kết quả.'], 422);
        }

        $exam = $attempt->exam;
        $result = $this->gradingService->formatReviewResult($attempt);
        $result['violation_events'] = $attempt->cheatLogs()->latest('id')->limit(20)
            ->get(['violation_type', 'detected_at', 'counted']);
        if ($attempt->isCancelled()) {
            $attempts = $exam->attempts()->notCancelled()->where('student_id', $attempt->student_id);
            $result['exam_id'] = $exam->id;
            $result['violation_policy'] = $exam->violation_policy;
            $result['max_cheat_warnings'] = $exam->max_cheat_warnings;
            $eligible = $exam->isAvailableToStudent($attempt->student_id);
            $active = (clone $attempts)->where('status', AttemptStatus::InProgress)->first();
            $result['can_resume'] = $eligible && $exam->isPublished() && $active
                && ! $active->setRelation('exam', $exam)->shouldAutoSubmitNow();
            $result['can_take'] = $eligible && $exam->isOpen() && ! $active && $exam->hasRemainingAttempts($attempts->count());
        }

        return response()->json($result);
    }

    public function heartbeat(Request $request, int $id): JsonResponse
    {
        $source = ExamAttempt::findOrFail($id);
        abort_unless($source->student_id === $request->user()->id, 403);
        $validated = $request->validate(['answers_revision' => 'nullable|integer|min:0']);

        return DB::transaction(function () use ($source, $request, $validated) {
            $attempt = $this->lockAttemptWithExam($source);
            if ($attempt->isCancelled()) {
                return $this->cancelledResponse($attempt);
            }
            app(AttemptSessionService::class)->check($attempt, $request);
            if ($attempt->isInProgress() && $attempt->shouldAutoSubmitNow()) {
                $attempt = $this->gradingService->grade($attempt, AttemptStatus::AutoSubmitted->value);
            }
            $attempt->update(['last_seen_at' => now()]);
            $state = [
                'attempt_id' => $attempt->id,
                'status' => $attempt->status->value,
                'server_time' => now()->toISOString(),
                'expires_at' => $attempt->expires_at->toISOString(),
                'remaining_seconds' => $attempt->remainingSeconds(),
                'answers_revision' => $attempt->answers_revision,
                'needs_review' => $attempt->needs_review_at !== null,
                'notices' => $attempt->proctorEvents()->whereNotNull('public_message')
                    ->whereIn('type', ['reminder', 'continue', 'approve_transfer', 'reject_transfer', 'time_added'])
                    ->whereNull('read_at')->orderBy('id')->limit(10)
                    ->get(['id', 'type', 'public_message', 'created_at']),
            ];
            if ($attempt->isInProgress() && ($validated['answers_revision'] ?? -1) !== $attempt->answers_revision) {
                $state['answers'] = $attempt->answers()->get(['question_id', 'selected_option_id', 'is_flagged', 'sync_version'])->map->syncState()->all();
            }

            return response()->json($state)->header('Cache-Control', 'no-store');
        });
    }

    public function acknowledgeNotice(Request $request, int $id, int $eventId): JsonResponse
    {
        $source = ExamAttempt::findOrFail($id);
        abort_unless($source->student_id === $request->user()->id, 403);

        return DB::transaction(function () use ($source, $request, $eventId) {
            $attempt = $this->lockAttemptWithExam($source);
            app(AttemptSessionService::class)->check($attempt, $request);
            $event = $attempt->proctorEvents()->whereNotNull('public_message')
                ->whereIn('type', ['reminder', 'continue', 'approve_transfer', 'reject_transfer', 'time_added'])
                ->findOrFail($eventId);
            if (! $event->read_at) {
                $event->update(['read_at' => now()]);
            }

            return response()->json(['id' => $event->id, 'read_at' => $event->read_at]);
        });
    }

    public function requestTransfer(Request $request, int $id): JsonResponse
    {
        $source = ExamAttempt::findOrFail($id);
        abort_unless($source->student_id === $request->user()->id, 403);
        $input = $request->validate(['write_session_id' => 'required|uuid']);

        return DB::transaction(function () use ($source, $input, $request) {
            $attempt = $this->lockAttemptWithExam($source);
            abort_unless($attempt->isInProgress() && ! $attempt->shouldAutoSubmitNow() && $attempt->exam->single_writer, 422);
            $hash = hash('sha256', $input['write_session_id']);
            if ($hash !== $attempt->pending_session_hash && $hash !== $attempt->write_session_hash) {
                // Only one pending destination; prevent another device replacing an awaiting request.
                abort_if($attempt->pending_session_hash !== null, 409, 'Đã có yêu cầu chuyển máy chờ giám thị.');
                $attempt->update(['pending_session_hash' => $hash]);
                ProctorEvent::create(['attempt_id' => $attempt->id, 'actor_id' => $request->user()->id, 'type' => 'transfer_requested']);
            }

            return response()->json(['message' => 'Đã yêu cầu chuyển máy. Hãy báo giám thị rồi bấm thử lại sau khi được duyệt.']);
        });
    }

    public function explanation(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::findOrFail($id);
        abort_unless($attempt->student_id === $request->user()->id, 403);
        $input = $request->validate(['details' => 'required|string|max:2000']);

        return DB::transaction(function () use ($attempt, $input) {
            $attempt = $this->lockAttemptWithExam($attempt);
            if ($attempt->isCancelled()) {
                return $this->cancelledResponse($attempt);
            }
            ProctorEvent::create(['attempt_id' => $attempt->id, 'actor_id' => $attempt->student_id, 'type' => 'explanation', 'details' => $input['details']]);

            return response()->json(['message' => 'Đã gửi giải trình tới giám thị.']);
        });
    }

    private function lockAttemptWithExam(ExamAttempt $attempt): ExamAttempt
    {
        $exam = Exam::whereKey($attempt->exam_id)->sharedLock()->firstOrFail();

        return ExamAttempt::whereKey($attempt->id)->lockForUpdate()->firstOrFail()->setRelation('exam', $exam);
    }

    private function cancelledResponse(ExamAttempt $attempt): JsonResponse
    {
        return response()->json([
            'code' => 'ATTEMPT_CANCELLED',
            'message' => 'Lượt thi đã được giáo viên hủy.',
            'attempt_id' => $attempt->id,
        ], 409);
    }

    public function reportQuestion(Request $request, int $id): JsonResponse
    {
        $attempt = ExamAttempt::with('exam')->findOrFail($id);

        if ($attempt->student_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không sở hữu lượt thi này.'], 403);
        }

        if ($attempt->isCancelled()) {
            return $this->cancelledResponse($attempt);
        }

        $validated = $request->validate([
            'question_id' => 'required|exists:questions,id',
            'content' => 'required|string|max:1000',
        ]);

        if (! $attempt->answers()->where('question_id', $validated['question_id'])->exists()) {
            return response()->json(['message' => 'Câu hỏi không thuộc lượt thi này.'], 422);
        }

        $feedback = QuestionFeedback::updateOrCreate(
            [
                'attempt_id' => $attempt->id,
                'question_id' => $validated['question_id'],
            ],
            [
                'student_id' => $request->user()->id,
                'exam_id' => $attempt->exam_id,
                'content' => $validated['content'],
                'status' => 'pending',
            ]
        );

        return response()->json([
            'message' => 'Đã gửi phản hồi / báo lỗi câu hỏi cho giáo viên thành công.',
            'feedback' => $feedback,
        ], 201);
    }
}
