<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\ExamAttempt;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClassroomController extends Controller
{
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

        if (!$classroom) {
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

        // Default: auto-approved or pending (let's default to approved for smooth student experience)
        $member = ClassroomMember::create([
            'classroom_id' => $classroom->id,
            'student_id' => $studentId,
            'status' => 'approved',
            'joined_at' => now(),
        ]);

        $classroom->load('subject:id,code,name', 'teacher:id,full_name');

        return response()->json([
            'message' => 'Tham gia lớp học thành công.',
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
            ->where('status', 'published')
            ->orderBy('start_time', 'desc')
            ->get();

        // Attach student's attempts summary
        $exams->transform(function ($exam) use ($studentId) {
            $attempts = ExamAttempt::where('exam_id', $exam->id)
                ->where('student_id', $studentId)
                ->orderBy('attempt_number', 'desc')
                ->get();

            $exam->my_attempts_count = $attempts->count();
            $exam->latest_attempt = $attempts->first();
            $exam->can_take = ($exam->max_attempts === 0 || $attempts->count() < $exam->max_attempts)
                && $exam->isOpen()
                && (!$exam->latest_attempt || !$exam->latest_attempt->isInProgress());

            return $exam;
        });

        return response()->json([
            'classroom' => $classroom,
            'exams' => $exams,
        ]);
    }
}

