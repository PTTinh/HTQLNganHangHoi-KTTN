<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\Role;
use App\Exports\ClassroomGradebookExport;
use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\User;
use App\Services\AccountEmailService;
use App\Services\GradebookService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Maatwebsite\Excel\Facades\Excel;

class ClassroomController extends Controller
{
    public function __construct(
        protected GradebookService $gradebookService
    ) {}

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
            'require_approval' => 'nullable|boolean',
        ]);

        $validated['teacher_id'] = $request->user()->id;
        $validated['class_code'] = $this->generateClassCode();
        $validated['is_active'] = true;
        $validated['require_approval'] = (bool) ($validated['require_approval'] ?? false);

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

        $members = ClassroomMember::with('student:id,full_name,email,student_code,student_code_verified,status')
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
            'require_approval' => 'boolean',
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
        $unverifiedStudentCodes = [];

        foreach ($request->input('identifiers') as $item) {
            $identifier = trim((string) $item);
            if ($identifier === '') {
                continue;
            }

            if (str_contains($identifier, '@')) {
                $normalizedEmail = AccountEmailService::normalize($identifier);
                $student = User::where('role', Role::Student)
                    ->where('status', 'active')
                    ->where('email', $normalizedEmail)
                    ->where(function ($vq) {
                        $vq->where('email_verification_required', false)
                            ->orWhereNotNull('email_verified_at');
                    })
                    ->first();

                if (! $student) {
                    $notFound[] = $identifier;

                    continue;
                }
            } else {
                $student = User::where('role', Role::Student)
                    ->where('status', 'active')
                    ->where('student_code', $identifier)
                    ->where('student_code_verified', true)
                    ->where(function ($vq) {
                        $vq->where('email_verification_required', false)
                            ->orWhereNotNull('email_verified_at');
                    })
                    ->first();

                if (! $student) {
                    $unverifiedExists = User::where('role', Role::Student)
                        ->where('student_code', $identifier)
                        ->where('student_code_verified', false)
                        ->exists();

                    if ($unverifiedExists) {
                        $unverifiedStudentCodes[] = $identifier;
                    } else {
                        $notFound[] = $identifier;
                    }

                    continue;
                }
            }

            ClassroomMember::firstOrCreate(
                ['classroom_id' => $id, 'student_id' => $student->id],
                ['status' => 'approved', 'joined_at' => now()]
            );

            $addedCount++;
        }

        $message = "Đã thêm thành công {$addedCount} học sinh vào lớp.";
        if (! empty($unverifiedStudentCodes)) {
            $message .= ' Bỏ qua '.count($unverifiedStudentCodes).' MSSV tự khai chưa được nhà trường xác thực.';
        }

        return response()->json([
            'message' => $message,
            'added_count' => $addedCount,
            'not_found' => $notFound,
            'unverified_student_codes' => $unverifiedStudentCodes,
        ]);
    }

    public function gradebook(Request $request, int $id): JsonResponse
    {
        $classroom = Classroom::findOrFail($id);

        if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không phụ trách lớp học này.'], 403);
        }

        return response()->json($this->gradebookService->build($classroom));
    }

    public function exportGradebook(Request $request, int $id)
    {
        $classroom = Classroom::findOrFail($id);

        if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không phụ trách lớp học này.'], 403);
        }

        $gradebook = $this->gradebookService->build($classroom);
        $fileName = 'So_diem_'.$classroom->class_code.'_'.date('Ymd_His').'.xlsx';

        return Excel::download(new ClassroomGradebookExport($gradebook), $fileName);
    }
}
