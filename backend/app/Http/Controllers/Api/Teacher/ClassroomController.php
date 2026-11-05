<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ClassroomController extends Controller
{
    private function generateClassCode(): string
    {
        do {
            $code = strtoupper(Str::random(6));
            // Avoid confusing characters
            $code = strtr($code, ['0' => 'A', 'O' => 'B', '1' => 'C', 'I' => 'D']);
        } while (Classroom::where('class_code', $code)->exists());

        return $code;
    }

    public function index(Request $request): JsonResponse
    {
        $teacher = $request->user();

        $query = Classroom::with(['subject:id,code,name'])
            ->withCount([
                'members as total_students' => fn ($q) => $q->where('status', 'approved'),
                'members as pending_students' => fn ($q) => $q->where('status', 'pending'),
                'exams',
            ]);

        if ($teacher->isTeacher()) {
            $query->where('teacher_id', $teacher->id);
        }

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('class_code', 'like', "%{$search}%");
            });
        }

        if ($request->boolean('all')) {
            return response()->json($query->orderBy('name')->get());
        }

        return response()->json($query->orderBy('id', 'desc')->paginate($request->input('per_page', 15)));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => 'required|exists:subjects,id',
            'name' => 'required|string|max:150',
            'academic_year' => 'nullable|string|max:20',
        ]);

        $validated['teacher_id'] = $request->user()->id;
        $validated['class_code'] = $this->generateClassCode();
        $validated['is_active'] = true;

        $classroom = Classroom::create($validated);
        $classroom->load('subject:id,code,name');

        return response()->json([
            'message' => 'Tạo lớp học thành công.',
            'classroom' => $classroom,
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $classroom = Classroom::with(['subject:id,code,name', 'teacher:id,full_name,email'])
            ->withCount(['exams'])
            ->findOrFail($id);

        if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không phụ trách lớp học này.'], 403);
        }

        $members = ClassroomMember::with('student:id,full_name,email,student_code,status')
            ->where('classroom_id', $id)
            ->orderBy('status')
            ->orderBy('joined_at', 'desc')
            ->get();

        return response()->json([
            'classroom' => $classroom,
            'members' => $members,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $classroom = Classroom::findOrFail($id);

        if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không phụ trách lớp học này.'], 403);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'academic_year' => 'nullable|string|max:20',
            'is_active' => 'boolean',
        ]);

        $classroom->update($validated);

        return response()->json([
            'message' => 'Cập nhật thông tin lớp học thành công.',
            'classroom' => $classroom,
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $classroom = Classroom::withCount('exams')->findOrFail($id);

        if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không phụ trách lớp học này.'], 403);
        }

        if ($classroom->exams_count > 0) {
            return response()->json(['message' => 'Không thể xóa lớp học đã được giao đề thi.'], 422);
        }

        $classroom->delete();

        return response()->json(['message' => 'Đã xóa lớp học thành công.']);
    }

    public function updateMemberStatus(Request $request, int $id, int $memberId): JsonResponse
    {
        $classroom = Classroom::findOrFail($id);

        if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không phụ trách lớp học này.'], 403);
        }

        $member = ClassroomMember::where('classroom_id', $id)->findOrFail($memberId);

        $action = $request->input('status'); // 'approved', 'blocked', 'remove'

        if ($action === 'remove') {
            $member->delete();
            return response()->json(['message' => 'Đã xóa học sinh khỏi lớp học.']);
        }

        $request->validate([
            'status' => 'required|in:approved,blocked,pending',
        ]);

        $member->update(['status' => $action]);

        return response()->json([
            'message' => 'Cập nhật trạng thái thành viên thành công.',
            'member' => $member,
        ]);
    }

    public function addStudents(Request $request, int $id): JsonResponse
    {
        $classroom = Classroom::findOrFail($id);

        if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không phụ trách lớp học này.'], 403);
        }

        $request->validate([
            'identifiers' => 'required|array', // list of emails or student_codes
            'identifiers.*' => 'string',
        ]);

        $addedCount = 0;
        $notFound = [];

        foreach ($request->input('identifiers') as $item) {
            $identifier = trim($item);
            if (empty($identifier)) {
                continue;
            }

            $student = User::where('role', Role::Student)
                ->where(function ($q) use ($identifier) {
                    $q->where('email', $identifier)
                        ->orWhere('student_code', $identifier);
                })
                ->first();

            if (!$student) {
                $notFound[] = $identifier;
                continue;
            }

            ClassroomMember::firstOrCreate(
                ['classroom_id' => $id, 'student_id' => $student->id],
                ['status' => 'approved', 'joined_at' => now()]
            );

            $addedCount++;
        }

        return response()->json([
            'message' => "Đã thêm thành công {$addedCount} học sinh vào lớp.",
            'added_count' => $addedCount,
            'not_found' => $notFound,
        ]);
    }
}

