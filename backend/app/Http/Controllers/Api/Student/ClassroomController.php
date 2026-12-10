<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\ReviewMode;
use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\Exam;
use App\Models\ExamAttempt;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClassroomController extends Controller
{
    private function attachAttemptSummary($exams, int $studentId)
    {
        $examIds = $exams->pluck('id')->all();
        $allAttempts = ! empty($examIds)
            ? ExamAttempt::whereIn('exam_id', $examIds)
                ->where('student_id', $studentId)
                ->orderBy('attempt_number', 'desc')
                ->get()
                ->groupBy('exam_id')
            : collect();

        return $exams->transform(function ($exam) use ($allAttempts) {
            $attempts = $allAttempts->get($exam->id, collect());

            $validAttempts = $attempts->reject->isCancelled();
            $exam->my_attempts_count = $validAttempts->count();
            $exam->latest_attempt = $validAttempts->first();
            $exam->final_score = $exam->resolveFinalScore($validAttempts);
            if ($exam->review_mode === ReviewMode::NoReview) {
                $exam->final_score = null;
            }
            $exam->attempts_history = $attempts->map(function (ExamAttempt $attempt) use ($exam) {
                if ($attempt->isCancelled() || $exam->review_mode === ReviewMode::NoReview) {
                    $attempt->total_score = null;
                    $attempt->correct_count = null;
                }

                return array_replace($attempt->toArray(), [
                    'status' => $attempt->isCancelled() ? 'cancelled' : $attempt->status->value,
                ]);
            })->values();

            $hasAccess = ! $exam->classrooms_exists || $exam->classrooms->isNotEmpty();
            $hasInProgress = $exam->latest_attempt?->isInProgress() ?? false;
            $exam->can_resume = $hasAccess && $hasInProgress && $exam->isPublished() && now()->gte($exam->start_time);
            $exam->can_take = $hasAccess && $exam->hasRemainingAttempts($validAttempts->count())
                && $exam->isOpen()
                && ! $hasInProgress;

            return $exam;
        });
    }

    public function index(Request $request): JsonResponse
    {
        $studentId = $request->user()->id;

        $memberships = ClassroomMember::with([
            'classroom.subject:id,code,name',
            'classroom.teacher:id,full_name,email',
        ])
            ->where('student_id', $studentId)
            ->where('status', '!=', 'blocked')
            ->orderBy('joined_at', 'desc')
            ->get();

        return response()->json($memberships);
    }

    public function join(Request $request): JsonResponse
    {
        $request->validate([
            'class_code' => 'required|string',
        ]);

        $code = strtoupper(trim($request->input('class_code')));
        $classroom = Classroom::where('class_code', $code)->where('is_active', true)->first();

        if (! $classroom) {
            return response()->json(['message' => 'Mã lớp không tồn tại hoặc lớp học đã bị đóng.'], 404);
        }

        $studentId = $request->user()->id;

        $existing = ClassroomMember::where('classroom_id', $classroom->id)
            ->where('student_id', $studentId)
            ->first();

        if ($existing) {
            if ($existing->status === 'blocked') {
                return response()->json(['message' => 'Bạn đã bị chặn khỏi lớp học này.'], 403);
            }
            if ($existing->status === 'approved') {
                return response()->json(['message' => 'Bạn đã là thành viên của lớp học này.', 'member' => $existing]);
            }

            return response()->json(['message' => 'Yêu cầu tham gia lớp đang chờ giáo viên phê duyệt.', 'member' => $existing]);
        }

        // Teacher decides whether joining by code needs manual approval
        $status = $classroom->require_approval ? 'pending' : 'approved';

        $member = ClassroomMember::create([
            'classroom_id' => $classroom->id,
            'student_id' => $studentId,
            'status' => $status,
            'joined_at' => now(),
        ]);

        $classroom->load('subject:id,code,name', 'teacher:id,full_name');

        return response()->json([
            'message' => $status === 'pending'
                ? 'Đã gửi yêu cầu tham gia lớp. Vui lòng chờ giáo viên phê duyệt.'
                : 'Tham gia lớp học thành công.',
            'classroom' => $classroom,
            'member' => $member,
        ], 201);
    }

    public function exams(Request $request, int $id): JsonResponse
    {
        $studentId = $request->user()->id;

        $member = ClassroomMember::where('classroom_id', $id)
            ->where('student_id', $studentId)
            ->where('status', 'approved')
            ->firstOrFail();

        $classroom = Classroom::findOrFail($id);

        $exams = $classroom->exams()
            ->whereIn('status', ['published', 'closed'])
            ->orderBy('start_time', 'desc')
            ->get();

        $this->attachAttemptSummary($exams, $studentId);

        return response()->json([
            'classroom' => $classroom,
            'exams' => $exams,
        ]);
    }

    public function allExams(Request $request): JsonResponse
    {
        $studentId = $request->user()->id;

        $classroomIds = ClassroomMember::where('student_id', $studentId)
            ->where('status', 'approved')
            ->pluck('classroom_id')
            ->all();

        $exams = Exam::with(['subject:id,code,name', 'classrooms' => fn ($q) => $q->whereIn('classrooms.id', $classroomIds)])
            ->withExists('classrooms')
            ->where(function ($query) use ($classroomIds, $studentId) {
                $query->where(function ($assigned) use ($classroomIds) {
                    $assigned->whereIn('status', ['published', 'closed'])
                        ->whereHas('classrooms', fn ($q) => $q->whereIn('classrooms.id', $classroomIds));
                })->orWhereHas('attempts', fn ($attempts) => $attempts->where('student_id', $studentId));
            })
            ->orderBy('start_time', 'desc')
            ->get();

        $this->attachAttemptSummary($exams, $studentId);

        $exams->each(function ($exam) {
            $exam->classroom_name = $exam->classrooms->pluck('name')->implode(', ');
            unset($exam->classrooms_exists);
        });

        return response()->json($exams);
    }

    public function findByCode(Request $request): JsonResponse
    {
        $request->validate([
            'exam_code' => 'required|string',
        ]);

        $code = strtoupper(trim($request->input('exam_code')));
        $exam = Exam::with(['subject:id,code,name', 'classrooms:id,name'])
            ->where('exam_code', $code)
            ->whereIn('status', ['published', 'closed'])
            ->first();

        if (! $exam) {
            return response()->json(['message' => 'Mã đề thi không tồn tại hoặc kỳ thi chưa được mở.'], 404);
        }

        $studentId = $request->user()->id;

        if ($exam->classrooms->isNotEmpty()) {
            $hasAccess = ClassroomMember::whereIn('classroom_id', $exam->classrooms->pluck('id'))
                ->where('student_id', $studentId)
                ->where('status', 'approved')
                ->exists();

            if (! $hasAccess) {
                return response()->json([
                    'message' => 'Bạn chưa tham gia lớp học được giao đề thi này ('.$exam->classrooms->pluck('name')->implode(', ').').',
                ], 403);
            }
        }

        $this->attachAttemptSummary(collect([$exam]), $studentId);

        return response()->json([
            'exam' => $exam,
        ]);
    }
}
