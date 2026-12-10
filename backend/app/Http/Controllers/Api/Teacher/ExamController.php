<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\Difficulty;
use App\Enums\ExamType;
use App\Enums\ReviewMode;
use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Exam;
use App\Models\ExamClassroom;
use App\Models\ExamMatrix;
use App\Models\ExamQuestion;
use App\Models\ExamQuestionSnapshot;
use App\Models\Question;
use App\Models\SystemSetting;
use App\Services\ExamSubjectValidator;
use App\Services\GradingService;
use App\Services\MatrixGeneratorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ExamController extends Controller
{
    public function __construct(
        protected MatrixGeneratorService $matrixService
    ) {}

    private function authorizeExamAccess(Request $request, Exam $exam): void
    {
        if ($request->user()->isTeacher() && $exam->teacher_id !== $request->user()->id) {
            abort(403, 'Bạn chỉ có quyền thao tác trên kỳ thi do chính mình tạo.');
        }
    }

    /**
     * Ensure every assigned classroom belongs to the current teacher (for teacher role) and matches the exam subject.
     *
     * @param  array<int, int|string>  $classroomIds
     */
    private function validateAssignedClassrooms(Request $request, array $classroomIds, int $subjectId): void
    {
        $uniqueIds = array_values(array_unique(array_map('intval', $classroomIds)));
        if (empty($uniqueIds)) {
            return;
        }

        $classrooms = Classroom::whereIn('id', $uniqueIds)->get(['id', 'teacher_id', 'subject_id', 'name']);

        foreach ($classrooms as $classroom) {
            if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
                abort(403, "Bạn chỉ có quyền giao đề thi cho lớp học do chính mình phụ trách ({$classroom->name}).");
            }
            if ((int) $classroom->subject_id !== $subjectId) {
                throw ValidationException::withMessages([
                    'classroom_ids' => ["Lớp học '{$classroom->name}' không thuộc môn học của kỳ thi."],
                ]);
            }
        }
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = Exam::with(['subject:id,code,name', 'teacher:id,full_name'])
            ->withCount(['classrooms', 'examQuestions', 'matrices', 'attempts', 'attempts as valid_attempts_count' => fn ($q) => $q->notCancelled()]);

        if ($user->isTeacher()) {
            $query->where('teacher_id', $user->id);
        }

        if ($subjectId = $request->input('subject_id')) {
            $query->where('subject_id', $subjectId);
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('exam_code', 'like', "%{$search}%");
            });
        }

        $exams = $query->orderBy('id', 'desc')->paginate($request->input('per_page', 15));

        return response()->json($exams);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => 'required|exists:subjects,id',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'exam_type' => ['required', Rule::enum(ExamType::class)],
            'duration_minutes' => 'required|integer|min:1|max:360',
            'start_time' => 'required|date',
            'end_time' => 'required|date|after:start_time',
            'max_attempts' => 'nullable|integer|min:0',
            'grading_method' => 'nullable|in:highest,latest,average',
            'total_score_scale' => 'nullable|numeric|min:1|max:100',
            'shuffle_questions' => 'boolean',
            'shuffle_options' => 'boolean',
            'review_mode' => ['nullable', Rule::enum(ReviewMode::class)],
            'max_cheat_warnings' => 'nullable|integer|min:1|max:20',
            'access_password' => 'nullable|string|max:50',
            'classroom_ids' => 'nullable|array',
            'classroom_ids.*' => 'exists:classrooms,id',
        ]);

        $validated['teacher_id'] = $request->user()->id;
        $validated['exam_code'] = 'EX'.strtoupper(Str::random(6));
        $validated['status'] = 'draft';
        $validated['max_attempts'] = $validated['max_attempts'] ?? 1;
        $validated['total_score_scale'] = $validated['total_score_scale'] ?? 10.0;
        $validated['max_cheat_warnings'] = $validated['max_cheat_warnings'] ?? (int) SystemSetting::getValue('default_max_cheat_warnings', 3);
        $validated['grading_method'] = $validated['grading_method'] ?? 'highest';
        $validated['violation_policy'] = 'proctor_review';
        $validated['single_writer'] = true;
        $validated['review_mode'] = $validated['review_mode'] ?? ReviewMode::AfterClosed->value;
        $validated['access_password'] = ! empty($validated['access_password'])
            ? Hash::make($validated['access_password'])
            : null;

        $this->validateAssignedClassrooms($request, $validated['classroom_ids'] ?? [], (int) $validated['subject_id']);

        $exam = DB::transaction(function () use ($validated) {
            $classroomIds = $validated['classroom_ids'] ?? [];
            unset($validated['classroom_ids']);

            $exam = Exam::create($validated);

            if (! empty($classroomIds)) {
                foreach ($classroomIds as $cId) {
                    ExamClassroom::create([
                        'exam_id' => $exam->id,
                        'classroom_id' => $cId,
                    ]);
                }
            }

            return $exam;
        });

        $exam->load(['subject:id,code,name', 'classrooms:id,name,class_code']);

        return response()->json([
            'message' => 'Tạo kỳ thi thành công.',
            'exam' => $exam,
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $exam = Exam::with([
            'subject:id,code,name',
            'teacher:id,full_name,email',
            'classrooms:id,name,class_code',
            'examQuestions.question.options',
            'examQuestions.question.category:id,subject_id',
            'matrices.category:id,name',
        ])
            ->withCount(['attempts'])
            ->findOrFail($id);

        $this->authorizeExamAccess($request, $exam);

        if (! $request->user()->isAdmin()) {
            $usableIds = Question::usableBy($request->user()->id)
                ->whereIn('id', $exam->examQuestions->pluck('question_id'))->pluck('id');
            $exam->setRelation('examQuestions', $exam->examQuestions->filter(
                fn ($eq) => $usableIds->contains($eq->question_id)
            )->values());
        }

        if ($exam->examQuestions) {
            foreach ($exam->examQuestions as $eq) {
                if ($eq->question && $eq->question->options) {
                    $eq->question->options->each->makeVisible('is_correct');
                }
            }
        }

        return response()->json($exam);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $exam = Exam::withCount('attempts')->findOrFail($id);
        $this->authorizeExamAccess($request, $exam);

        if ($exam->attempts_count > 0) {
            // Limited update if attempts exist
            $validated = $request->validate([
                'title' => 'required|string|max:255',
                'description' => 'nullable|string',
                'end_time' => 'required|date|after:'.$exam->start_time->toISOString(),
                'review_mode' => ['required', Rule::enum(ReviewMode::class)],
                'grading_method' => 'nullable|in:highest,latest,average',
            ]);
            $exam = DB::transaction(function () use ($id, $validated) {
                $exam = Exam::whereKey($id)->lockForUpdate()->firstOrFail();
                $this->saveExamSettings($exam, $validated);

                return $exam;
            });

            return response()->json([
                'message' => 'Đã cập nhật thông tin kỳ thi (cấu hình câu hỏi không thể thay đổi do đã có thí sinh làm bài).',
                'exam' => $exam,
            ]);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'duration_minutes' => 'required|integer|min:1|max:360',
            'start_time' => 'required|date',
            'end_time' => 'required|date|after:start_time',
            'max_attempts' => 'nullable|integer|min:0',
            'grading_method' => 'nullable|in:highest,latest,average',
            'total_score_scale' => 'nullable|numeric|min:1|max:100',
            'shuffle_questions' => 'boolean',
            'shuffle_options' => 'boolean',
            'review_mode' => ['nullable', Rule::enum(ReviewMode::class)],
            'max_cheat_warnings' => 'nullable|integer|min:1|max:20',
            'access_password' => 'nullable|string|max:50',
            'clear_password' => 'nullable|boolean',
            'classroom_ids' => 'nullable|array',
            'classroom_ids.*' => 'exists:classrooms,id',
        ]);

        if (! empty($validated['clear_password'])) {
            $validated['access_password'] = null;
        } elseif (! empty($validated['access_password'])) {
            $validated['access_password'] = Hash::make($validated['access_password']);
        } else {
            unset($validated['access_password']);
        }
        unset($validated['clear_password']);

        if (isset($validated['classroom_ids'])) {
            $this->validateAssignedClassrooms($request, $validated['classroom_ids'], (int) $exam->subject_id);
        }

        $exam = DB::transaction(function () use ($id, $validated) {
            $exam = Exam::whereKey($id)->lockForUpdate()->firstOrFail();
            if (isset($validated['classroom_ids'])) {
                $exam->classrooms()->sync($validated['classroom_ids']);
                unset($validated['classroom_ids']);
            }
            $this->saveExamSettings($exam, $validated);

            return $exam;
        });

        $exam->load(['subject:id,code,name', 'classrooms:id,name,class_code']);

        return response()->json([
            'message' => 'Cập nhật kỳ thi thành công.',
            'exam' => $exam,
        ]);
    }

    private function saveExamSettings(Exam $exam, array $validated): void
    {
        $hasEnded = $exam->isPublished() && $exam->isClosed();
        $exam->fill($validated);
        if ($hasEnded && ! $exam->isClosed()) {
            throw ValidationException::withMessages(['end_time' => 'Không thể mở lại kỳ thi đã hết giờ.']);
        }
        $exam->save();
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $exam = Exam::withCount('attempts')->findOrFail($id);
        $this->authorizeExamAccess($request, $exam);

        if ($exam->attempts_count > 0) {
            return response()->json(['message' => 'Không thể xóa kỳ thi đã có thí sinh làm bài.'], 422);
        }

        $exam->delete();

        return response()->json(['message' => 'Đã xóa kỳ thi thành công.']);
    }

    public function duplicate(Request $request, int $id): JsonResponse
    {
        $original = Exam::with(['examQuestions', 'matrices', 'classrooms'])->findOrFail($id);
        $this->authorizeExamAccess($request, $original);

        $copy = DB::transaction(function () use ($original, $request) {
            $newExam = Exam::create([
                'teacher_id' => $request->user()->id,
                'subject_id' => $original->subject_id,
                'title' => $original->title.' (Bản sao)',
                'description' => $original->description,
                'exam_code' => 'EX'.strtoupper(Str::random(6)),
                'exam_type' => $original->exam_type,
                'duration_minutes' => $original->duration_minutes,
                'start_time' => now(),
                'end_time' => now()->addDays(7),
                'max_attempts' => $original->max_attempts,
                'grading_method' => $original->grading_method ?? 'highest',
                'total_score_scale' => $original->total_score_scale,
                'shuffle_questions' => $original->shuffle_questions,
                'shuffle_options' => $original->shuffle_options,
                'review_mode' => $original->review_mode,
                'max_cheat_warnings' => $original->max_cheat_warnings,
                'violation_policy' => 'proctor_review',
                'single_writer' => true,
                'access_password' => $original->access_password,
                'status' => 'draft',
            ]);

            foreach ($original->examQuestions as $eq) {
                ExamQuestion::create([
                    'exam_id' => $newExam->id,
                    'question_id' => $eq->question_id,
                    'score' => $eq->score,
                    'order_index' => $eq->order_index,
                ]);
            }

            foreach ($original->matrices as $m) {
                ExamMatrix::create([
                    'exam_id' => $newExam->id,
                    'category_id' => $m->category_id,
                    'difficulty' => $m->difficulty,
                    'question_count' => $m->question_count,
                    'score_per_question' => $m->score_per_question,
                ]);
            }

            return $newExam;
        });

        return response()->json([
            'message' => 'Nhân bản đề thi thành công (trạng thái Bản nháp).',
            'exam' => $copy,
        ], 201);
    }

    public function updateFixedQuestions(Request $request, int $id): JsonResponse
    {
        $exam = Exam::withCount('attempts')->findOrFail($id);
        $this->authorizeExamAccess($request, $exam);

        if ($exam->attempts_count > 0) {
            return response()->json(['message' => 'Không thể sửa danh sách câu hỏi khi đã có thí sinh làm bài.'], 422);
        }

        if ($exam->exam_type !== ExamType::Fixed) {
            return response()->json(['message' => 'Chức năng chỉ áp dụng cho đề thi cố định.'], 422);
        }

        $validated = $request->validate([
            'questions' => 'required|array|min:1',
            'questions.*.question_id' => 'bail|required|integer|exists:questions,id',
            'questions.*.score' => 'required|numeric|min:0.01',
            'questions.*.order_index' => 'nullable|integer',
        ]);

        $questionIds = collect($validated['questions'])->pluck('question_id')->unique();
        if (! $request->user()->isAdmin() && Question::usableBy($request->user()->id)->whereIn('id', $questionIds)->count() !== $questionIds->count()) {
            abort(403, 'Bạn không có quyền sử dụng một số câu hỏi trong đề.');
        }

        DB::transaction(function () use ($id, $validated, $questionIds) {
            $exam = Exam::whereKey($id)->lockForUpdate()->firstOrFail();
            if ($exam->attempts()->exists()) {
                throw ValidationException::withMessages(['questions' => 'Không thể sửa danh sách câu hỏi khi đã có thí sinh làm bài.']);
            }
            ExamSubjectValidator::questions($exam->subject_id, $validated['questions']);
            $exam->examQuestions()->delete();
            $exam->questionSnapshots()->whereNotIn('question_id', $questionIds)->delete();

            foreach ($validated['questions'] as $idx => $item) {
                ExamQuestion::create([
                    'exam_id' => $exam->id,
                    'question_id' => $item['question_id'],
                    'score' => $item['score'],
                    'order_index' => $item['order_index'] ?? ($idx + 1),
                ]);
            }
            if ($exam->isPublished()) {
                ExamQuestionSnapshot::freezeForExam($exam->id, $questionIds->all());
            }
        });

        return response()->json([
            'message' => 'Đã lưu danh sách câu hỏi cho đề thi cố định.',
            'total_questions' => count($validated['questions']),
        ]);
    }

    public function checkMatrix(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => 'sometimes|required|integer|exists:subjects,id',
            'matrices' => 'required|array|min:1',
            'matrices.*.category_id' => 'bail|required|integer|exists:question_categories,id',
            'matrices.*.difficulty' => ['required', Rule::enum(Difficulty::class)],
            'matrices.*.question_count' => 'required|integer|min:1',
            'matrices.*.score_per_question' => 'required|numeric|min:0.01',
        ]);

        if (isset($validated['subject_id'])) {
            ExamSubjectValidator::categories($validated['subject_id'], $validated['matrices'], 'matrices');
        }
        $result = $this->matrixService->checkAvailability($validated['matrices'], $request->user()->id);

        return response()->json($result);
    }

    public function updateMatrix(Request $request, int $id): JsonResponse
    {
        $exam = Exam::withCount('attempts')->findOrFail($id);
        $this->authorizeExamAccess($request, $exam);

        if ($exam->attempts_count > 0) {
            return response()->json(['message' => 'Không thể sửa ma trận khi đã có thí sinh làm bài.'], 422);
        }

        if ($exam->exam_type !== ExamType::Matrix) {
            return response()->json(['message' => 'Chức năng chỉ áp dụng cho đề thi sinh theo ma trận.'], 422);
        }

        $validated = $request->validate([
            'matrices' => 'required|array|min:1',
            'matrices.*.category_id' => 'bail|required|integer|exists:question_categories,id',
            'matrices.*.difficulty' => ['required', Rule::enum(Difficulty::class)],
            'matrices.*.question_count' => 'required|integer|min:1',
            'matrices.*.score_per_question' => 'required|numeric|min:0.01',
        ]);

        return DB::transaction(function () use ($id, $validated) {
            $exam = Exam::whereKey($id)->lockForUpdate()->firstOrFail();
            if ($exam->attempts()->exists()) {
                throw ValidationException::withMessages(['matrices' => 'Không thể sửa ma trận khi đã có thí sinh làm bài.']);
            }
            ExamSubjectValidator::categories($exam->subject_id, $validated['matrices'], 'matrices');
            $check = $this->matrixService->checkAvailability($validated['matrices'], $exam->teacher_id);
            if (! $check['is_valid']) {
                return response()->json([
                    'message' => 'Số lượng câu hỏi trong ngân hàng không đủ để đáp ứng ma trận đề thi.',
                    'details' => $check,
                ], 422);
            }

            $exam->matrices()->delete();

            foreach ($validated['matrices'] as $item) {
                ExamMatrix::create([
                    'exam_id' => $exam->id,
                    'category_id' => $item['category_id'],
                    'difficulty' => $item['difficulty'],
                    'question_count' => $item['question_count'],
                    'score_per_question' => $item['score_per_question'],
                ]);
            }

            return response()->json([
                'message' => 'Đã lưu cấu hình ma trận đề thi.',
                'summary' => $check,
            ]);
        });
    }

    public function publish(Request $request, int $id): JsonResponse
    {
        return DB::transaction(function () use ($request, $id) {
            $exam = Exam::whereKey($id)->lockForUpdate()->firstOrFail();
            $this->authorizeExamAccess($request, $exam);
            if ($exam->isClosed()) {
                return response()->json(['message' => 'Không thể phát hành kỳ thi đã kết thúc.'], 422);
            }
            $exam->load(['examQuestions', 'matrices']);
            if ($exam->status === 'draft') {
                if ($exam->exam_type === ExamType::Fixed) {
                    ExamSubjectValidator::questions($exam->subject_id, $exam->examQuestions->toArray());
                } else {
                    ExamSubjectValidator::categories($exam->subject_id, $exam->matrices->toArray(), 'matrices');
                }
            }

            if ($exam->exam_type === ExamType::Fixed && $exam->examQuestions->isEmpty()) {
                return response()->json(['message' => 'Đề thi cố định chưa có câu hỏi nào.'], 422);
            }

            if ($exam->exam_type === ExamType::Matrix) {
                if ($exam->matrices->isEmpty()) {
                    return response()->json(['message' => 'Đề thi ma trận chưa được thiết lập các quy tắc rút đề.'], 422);
                }
                $check = $this->matrixService->checkAvailability($exam->matrices->toArray(), $exam->teacher_id);
                if (! $check['is_valid']) {
                    return response()->json(['message' => 'Ngân hàng câu hỏi hiện không đủ số lượng để sinh đề theo ma trận.'], 422);
                }
            }

            if ($exam->exam_type === ExamType::Fixed) {
                ExamQuestionSnapshot::freezeForExam(
                    $exam->id,
                    $exam->examQuestions->pluck('question_id')->all()
                );
            }
            $exam->update(['status' => 'published']);

            return response()->json([
                'message' => 'Đã phát hành kỳ thi thành công.',
                'exam' => $exam,
            ]);
        });
    }

    /**
     * Teacher preview: build a sample paper (draws a random set for matrix exams) including correct answers.
     * Nothing is persisted, so previews never affect attempts or statistics.
     */
    public function preview(Request $request, int $id): JsonResponse
    {
        $exam = Exam::with(['subject:id,code,name', 'examQuestions', 'matrices'])->findOrFail($id);
        $this->authorizeExamAccess($request, $exam);

        try {
            if ($exam->exam_type === ExamType::Fixed) {
                $items = $exam->examQuestions
                    ->map(fn ($eq) => ['question_id' => $eq->question_id, 'score' => (float) $eq->score])
                    ->all();
            } else {
                $items = $this->matrixService->pick($exam->matrices->all(), $exam->teacher_id);
            }
        } catch (ValidationException $e) {
            return response()->json([
                'message' => collect($e->errors())->flatten()->first() ?? 'Không thể rút thử đề từ ma trận.',
            ], 422);
        }

        if (empty($items)) {
            return response()->json(['message' => 'Đề thi chưa có câu hỏi nào để xem thử.'], 422);
        }

        if ($exam->shuffle_questions) {
            shuffle($items);
        }

        $questions = Question::with(['options', 'category:id,name'])
            ->whereIn('id', array_column($items, 'question_id'))
            ->when(! $request->user()->isAdmin(), fn ($q) => $q->usableBy($request->user()->id))
            ->get()
            ->keyBy('id');

        if ($questions->count() !== count(array_unique(array_column($items, 'question_id')))) {
            abort(403, 'Bạn không có quyền sử dụng một số câu hỏi trong đề.');
        }

        $alphabet = ['A', 'B', 'C', 'D', 'E', 'F'];
        $paper = [];
        foreach ($items as $idx => $item) {
            $q = $questions->get($item['question_id']);
            if (! $q) {
                continue;
            }
            $options = $q->options->values();
            if ($exam->shuffle_options) {
                $options = $options->shuffle()->values();
            }
            $paper[] = [
                'order' => $idx + 1,
                'question_id' => $q->id,
                'content' => $q->content,
                'difficulty' => $q->difficulty?->value,
                'category' => $q->category?->name,
                'explanation' => $q->explanation,
                'score' => round((float) $item['score'], 2),
                'options' => $options->map(fn ($o, $i) => [
                    'id' => $o->id,
                    'display_label' => $alphabet[$i] ?? chr(65 + $i),
                    'content' => $o->content,
                    'is_correct' => (bool) $o->is_correct,
                ])->all(),
            ];
        }

        return response()->json([
            'exam' => [
                'id' => $exam->id,
                'title' => $exam->title,
                'exam_code' => $exam->exam_code,
                'exam_type' => $exam->exam_type->value,
                'duration_minutes' => $exam->duration_minutes,
                'total_score_scale' => $exam->total_score_scale,
                'subject' => $exam->subject,
            ],
            'total_questions' => count($paper),
            'total_score' => round(array_sum(array_column($paper, 'score')), 2),
            'questions' => $paper,
        ]);
    }

    public function close(Request $request, int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $this->authorizeExamAccess($request, $exam);
        app(GradingService::class)->closeExam($exam);

        return response()->json([
            'message' => 'Đã đóng kỳ thi và khóa nhận đáp án. Các bài đang mở được chấm theo từng nhóm bởi lịch nền.',
            'exam' => $exam,
        ]);
    }
}
