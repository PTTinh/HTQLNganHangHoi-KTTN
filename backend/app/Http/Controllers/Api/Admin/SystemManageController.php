<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\CheatLog;
use App\Models\Classroom;
use App\Models\DocumentImport;
use App\Models\Exam;
use App\Models\Question;
use App\Models\QuestionFeedback;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\GradingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SystemManageController extends Controller
{
    // ================= CLASSROOMS & EXAMS OVERVIEW =================

    public function classrooms(Request $request): JsonResponse
    {
        $query = Classroom::with(['teacher:id,full_name,email', 'subject:id,code,name'])
            ->withCount([
                'members as approved_students_count' => fn ($q) => $q->where('status', 'approved'),
                'members as pending_students_count' => fn ($q) => $q->where('status', 'pending'),
                'exams',
            ]);

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('class_code', 'like', "%{$search}%");
            });
        }

        if ($subjectId = $request->input('subject_id')) {
            $query->where('subject_id', $subjectId);
        }

        if ($teacherId = $request->input('teacher_id')) {
            $query->where('teacher_id', $teacherId);
        }

        return response()->json($query->orderBy('id', 'desc')->paginate($request->input('per_page', 15)));
    }

    public function assignTeacher(Request $request, int $id): JsonResponse
    {
        $classroom = Classroom::findOrFail($id);

        $validated = $request->validate([
            'teacher_id' => 'required|exists:users,id',
        ]);

        $teacher = User::where('id', $validated['teacher_id'])
            ->whereIn('role', [Role::Teacher, Role::Admin])
            ->where('teacher_approval_pending', false)
            ->firstOrFail();

        DB::transaction(function () use ($classroom, $teacher) {
            $oldTeacherId = $classroom->teacher_id;
            $classroom->update(['teacher_id' => $teacher->id]);

            if ($oldTeacherId && $oldTeacherId !== $teacher->id) {
                Exam::where('teacher_id', $oldTeacherId)
                    ->whereHas('classrooms', fn ($q) => $q->where('classrooms.id', $classroom->id))
                    ->whereDoesntHave('classrooms', fn ($q) => $q->where('classrooms.id', '!=', $classroom->id))
                    ->update(['teacher_id' => $teacher->id]);
            }
        });

        $classroom->load(['teacher:id,full_name,email', 'subject:id,code,name']);

        return response()->json([
            'message' => "Đã chuyển giao phụ trách lớp {$classroom->name} cho giáo viên {$teacher->full_name}.",
            'classroom' => $classroom,
        ]);
    }

    public function closeExamEmergency(Request $request, int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        app(GradingService::class)->closeExam($exam);

        return response()->json([
            'message' => "Đã khóa nhận đáp án kỳ thi '{$exam->title}' (Mã: {$exam->exam_code}). Lịch nền tiếp tục chấm các lượt đang mở.",
            'exam' => $exam,
        ]);
    }

    // ================= QUESTION MODERATION =================

    public function pendingQuestions(Request $request): JsonResponse
    {
        $query = Question::with([
            'category:id,name,subject_id',
            'category.subject:id,code,name',
            'creator:id,full_name,email',
            'options',
        ])
            ->where('visibility', Question::VISIBILITY_PENDING);

        if ($subjectId = $request->input('subject_id')) {
            $query->whereHas('category', fn ($q) => $q->where('subject_id', $subjectId));
        }

        if ($search = $request->input('search')) {
            $query->where('content', 'like', "%{$search}%");
        }

        $questions = $query->orderBy('updated_at', 'desc')->paginate($request->input('per_page', 15));

        $questions->getCollection()->each(function ($q) {
            $q->options->each->makeVisible('is_correct');
        });

        return response()->json($questions);
    }

    public function approveQuestion(Request $request, int $id): JsonResponse
    {
        $question = Question::findOrFail($id);

        $question->update([
            'visibility' => Question::VISIBILITY_PUBLIC,
        ]);

        return response()->json([
            'message' => 'Đã phê duyệt câu hỏi vào Ngân hàng câu hỏi chung toàn trường.',
            'question' => $question,
        ]);
    }

    public function rejectQuestion(Request $request, int $id): JsonResponse
    {
        $question = Question::findOrFail($id);

        $validated = $request->validate([
            'reason' => 'nullable|string|max:500',
        ]);

        $question->update([
            'visibility' => Question::VISIBILITY_PRIVATE,
        ]);

        return response()->json([
            'message' => 'Đã từ chối đưa câu hỏi lên kho chung. Câu hỏi đã trở về kho cá nhân của giáo viên.',
            'question' => $question,
        ]);
    }

    // ================= AUDIT & SECURITY LOGS =================

    public function auditLogs(Request $request): JsonResponse
    {
        $type = $request->input('type', 'all'); // all, cheat, import, feedback
        $perPage = (int) $request->input('per_page', 20);

        $cheatLogs = collect();
        if (in_array($type, ['all', 'cheat'])) {
            $cheatLogs = CheatLog::with([
                'attempt.student:id,full_name,student_code,email',
                'attempt.exam:id,title,exam_code',
            ])
                ->orderBy('detected_at', 'desc')
                ->limit(50)
                ->get()
                ->map(fn ($log) => [
                    'id' => 'cheat_'.$log->id,
                    'category' => 'cheat',
                    'event' => 'Gian lận thi: '.$log->violation_type->value,
                    'user_name' => $log->attempt?->student?->full_name ?? 'N/A',
                    'user_code' => $log->attempt?->student?->student_code ?? '',
                    'target' => $log->attempt?->exam?->title ?? 'N/A',
                    'details' => $log->details ?: 'Vi phạm: '.$log->violation_type->value,
                    'created_at' => $log->detected_at?->toISOString() ?? $log->created_at->toISOString(),
                ]);
        }

        $importLogs = collect();
        if (in_array($type, ['all', 'import'])) {
            $importLogs = DocumentImport::with('uploader:id,full_name,email')
                ->orderBy('created_at', 'desc')
                ->limit(50)
                ->get()
                ->map(fn ($imp) => [
                    'id' => 'import_'.$imp->id,
                    'category' => 'import',
                    'event' => 'Bóc tách tệp: '.strtoupper($imp->file_type),
                    'user_name' => $imp->uploader?->full_name ?? 'N/A',
                    'user_code' => '',
                    'target' => $imp->original_filename,
                    'details' => "Số câu bóc tách: {$imp->parsed_count} - Trạng thái: {$imp->status}",
                    'created_at' => $imp->created_at->toISOString(),
                ]);
        }

        $feedbackLogs = collect();
        if (in_array($type, ['all', 'feedback'])) {
            $feedbackLogs = QuestionFeedback::with(['student:id,full_name,student_code', 'exam:id,title'])
                ->orderBy('created_at', 'desc')
                ->limit(50)
                ->get()
                ->map(fn ($fb) => [
                    'id' => 'feedback_'.$fb->id,
                    'category' => 'feedback',
                    'event' => 'Báo lỗi câu hỏi',
                    'user_name' => $fb->student?->full_name ?? 'N/A',
                    'user_code' => $fb->student?->student_code ?? '',
                    'target' => $fb->exam?->title ?? 'Câu hỏi #'.$fb->question_id,
                    'details' => mb_substr($fb->content, 0, 100).'... (Trạng thái: '.$fb->status.')',
                    'created_at' => $fb->created_at->toISOString(),
                ]);
        }

        $merged = $cheatLogs->concat($importLogs)->concat($feedbackLogs)
            ->sortByDesc('created_at')
            ->values()
            ->slice(0, $perPage);

        return response()->json([
            'logs' => $merged->values(),
            'total' => $merged->count(),
            'counts' => [
                'cheat' => CheatLog::count(),
                'import' => DocumentImport::count(),
                'feedback' => QuestionFeedback::count(),
            ],
        ]);
    }

    // ================= SYSTEM SETTINGS =================

    public function getSettings(): JsonResponse
    {
        return response()->json(SystemSetting::allSettings());
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'max_upload_size_kb' => 'nullable|integer|min:1024|max:102400',
            'grace_period_seconds' => 'nullable|integer|min:0|max:120',
            'default_max_cheat_warnings' => 'nullable|integer|min:1|max:20',
            'current_semester' => 'nullable|string|max:50',
            'school_name' => 'nullable|string|max:150',
            'student_practice_enabled' => 'nullable|boolean',
        ]);

        SystemSetting::setMany($validated);

        return response()->json([
            'message' => 'Cập nhật cấu hình hệ thống thành công.',
            'settings' => SystemSetting::allSettings(),
        ]);
    }
}
