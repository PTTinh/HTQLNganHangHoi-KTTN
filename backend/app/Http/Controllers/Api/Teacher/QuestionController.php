<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\Difficulty;
use App\Http\Controllers\Controller;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\QuestionFeedback;
use App\Models\QuestionOption;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class QuestionController extends Controller
{
    /**
     * Normalise a tags payload into a unique list of short trimmed strings.
     */
    private function normaliseTags($tags): ?array
    {
        if ($tags === null) {
            return null;
        }
        if (is_string($tags)) {
            $tags = explode(',', $tags);
        }

        $clean = collect($tags)
            ->map(fn ($t) => mb_substr(trim((string) $t), 0, 50))
            ->filter()
            ->unique()
            ->values()
            ->all();

        return empty($clean) ? null : $clean;
    }

    /**
     * Teachers may request public visibility but only admins may publish directly.
     */
    private function resolveVisibility(Request $request, ?string $requested, ?string $current = null): string
    {
        $requested = $requested ?: ($current ?? ($request->user()->isAdmin() ? Question::VISIBILITY_PUBLIC : Question::VISIBILITY_PRIVATE));

        if ($requested === Question::VISIBILITY_PUBLIC && ! $request->user()->isAdmin()) {
            // A teacher cannot self-publish; keep already-public questions public, otherwise send to moderation
            return $current === Question::VISIBILITY_PUBLIC ? Question::VISIBILITY_PUBLIC : Question::VISIBILITY_PENDING;
        }

        return $requested;
    }

    private function canView(Request $request, Question $question): bool
    {
        $user = $request->user();

        return $user->isAdmin()
            || $question->visibility === Question::VISIBILITY_PUBLIC
            || $question->created_by === $user->id;
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Question::with(['category:id,name,subject_id', 'creator:id,full_name,role', 'options']);

        $scope = $request->input('scope');
        if ($scope === 'mine') {
            $query->where('created_by', $user->id);
        } elseif ($scope === 'public') {
            $query->where('visibility', Question::VISIBILITY_PUBLIC);
        } elseif (! $user->isAdmin()) {
            // Default: everything the teacher may use (shared bank + own private questions)
            $query->usableBy($user->id);
        }

        if ($subjectId = $request->input('subject_id')) {
            $query->whereHas('category', fn ($q) => $q->where('subject_id', $subjectId));
        }

        if ($categoryId = $request->input('category_id')) {
            $cat = QuestionCategory::find($categoryId);
            if ($cat) {
                $categoryIds = $cat->getAllDescendantIds();
                $query->whereIn('category_id', $categoryIds);
            } else {
                $query->where('category_id', $categoryId);
            }
        }

        if ($difficulty = $request->input('difficulty')) {
            $query->where('difficulty', $difficulty);
        }

        if ($visibility = $request->input('visibility')) {
            $query->where('visibility', $visibility);
        }

        if ($tag = trim((string) $request->input('tag'))) {
            $query->whereJsonContains('tags', $tag);
        }

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('content', 'like', "%{$search}%")
                    ->orWhere('explanation', 'like', "%{$search}%");
            });
        }

        $questions = $query->orderBy('id', 'desc')->paginate($request->input('per_page', 15));

        // Make is_correct visible for teachers
        $questions->getCollection()->each(function ($question) {
            $question->options->each->makeVisible('is_correct');
        });

        return response()->json($questions);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => 'required|exists:question_categories,id',
            'content' => 'required|string',
            'difficulty' => ['required', Rule::enum(Difficulty::class)],
            'explanation' => 'nullable|string',
            'is_active' => 'boolean',
            'visibility' => 'nullable|in:private,pending_public,public',
            'tags' => 'nullable|array|max:10',
            'tags.*' => 'string|max:50',
            'options' => 'required|array|min:2|max:6',
            'options.*.label' => 'required|string|max:2',
            'options.*.content' => 'required|string',
            'options.*.is_correct' => 'required|boolean',
        ]);

        $correctCount = count(array_filter($validated['options'], fn ($o) => ! empty($o['is_correct'])));
        if ($correctCount !== 1) {
            return response()->json(['message' => 'Câu hỏi phải có đúng 1 đáp án đúng.'], 422);
        }

        $visibility = $this->resolveVisibility($request, $validated['visibility'] ?? null);

        $question = DB::transaction(function () use ($validated, $request, $visibility) {
            $q = Question::create([
                'category_id' => $validated['category_id'],
                'created_by' => $request->user()->id,
                'content' => $validated['content'],
                'difficulty' => $validated['difficulty'],
                'explanation' => $validated['explanation'] ?? null,
                'is_active' => $validated['is_active'] ?? true,
                'visibility' => $visibility,
                'tags' => $this->normaliseTags($validated['tags'] ?? null),
            ]);

            foreach ($validated['options'] as $idx => $opt) {
                QuestionOption::create([
                    'question_id' => $q->id,
                    'label' => $opt['label'],
                    'content' => $opt['content'],
                    'is_correct' => $opt['is_correct'],
                    'sort_order' => $idx + 1,
                ]);
            }

            return $q;
        });

        $question->load(['category:id,name', 'options']);
        $question->options->each->makeVisible('is_correct');

        return response()->json([
            'message' => 'Tạo câu hỏi thành công.',
            'question' => $question,
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $question = Question::with(['category', 'options', 'creator:id,full_name'])->findOrFail($id);

        if (! $this->canView($request, $question)) {
            return response()->json(['message' => 'Câu hỏi này thuộc kho cá nhân của giáo viên khác.'], 403);
        }

        $question->options->each->makeVisible('is_correct');

        return response()->json($question);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $question = Question::findOrFail($id);

        if ($request->user()->isTeacher() && $question->created_by !== $request->user()->id) {
            return response()->json([
                'message' => 'Bạn chỉ có quyền chỉnh sửa câu hỏi do chính mình tạo. Hãy dùng chức năng Nhân bản câu hỏi nếu muốn tạo bản sao riêng.',
            ], 403);
        }

        $validated = $request->validate([
            'category_id' => 'required|exists:question_categories,id',
            'content' => 'required|string',
            'difficulty' => ['required', Rule::enum(Difficulty::class)],
            'explanation' => 'nullable|string',
            'is_active' => 'boolean',
            'visibility' => 'nullable|in:private,pending_public,public',
            'tags' => 'nullable|array|max:10',
            'tags.*' => 'string|max:50',
            'options' => 'required|array|min:2|max:6',
            'options.*.id' => 'nullable|integer',
            'options.*.label' => 'required|string|max:2',
            'options.*.content' => 'required|string',
            'options.*.is_correct' => 'required|boolean',
        ]);

        $correctCount = count(array_filter($validated['options'], fn ($o) => ! empty($o['is_correct'])));
        if ($correctCount !== 1) {
            return response()->json(['message' => 'Câu hỏi phải có đúng 1 đáp án đúng.'], 422);
        }

        $visibility = $this->resolveVisibility($request, $validated['visibility'] ?? null, $question->visibility);

        DB::transaction(function () use ($question, $validated, $visibility) {
            $question = Question::whereKey($question->id)->lockForUpdate()->firstOrFail();
            $existingOptions = $question->options()->orderBy('sort_order')->orderBy('id')->get()->values();
            if ($question->attemptAnswers()->exists() && count($validated['options']) !== $existingOptions->count()) {
                throw ValidationException::withMessages(['options' => 'Câu hỏi đã có lượt thi phải giữ nguyên số lượng phương án.']);
            }

            // Reserve explicit IDs first so positional fallback cannot reuse them.
            $explicitIds = collect($validated['options'])->pluck('id')->filter()->map(fn ($id) => (int) $id);
            if ($explicitIds->unique()->count() !== $explicitIds->count() || $explicitIds->diff($existingOptions->pluck('id'))->isNotEmpty()) {
                throw ValidationException::withMessages(['options' => 'ID phương án bị trùng hoặc không thuộc câu hỏi.']);
            }
            $unmatched = $existingOptions->whereNotIn('id', $explicitIds)->values();
            $retainedIds = [];
            $question->update([
                'category_id' => $validated['category_id'],
                'content' => $validated['content'],
                'difficulty' => $validated['difficulty'],
                'explanation' => $validated['explanation'] ?? null,
                'is_active' => $validated['is_active'] ?? true,
                'visibility' => $visibility,
                'tags' => array_key_exists('tags', $validated) ? $this->normaliseTags($validated['tags']) : $question->tags,
            ]);

            foreach ($validated['options'] as $idx => $opt) {
                $existing = isset($opt['id']) ? $existingOptions->firstWhere('id', (int) $opt['id']) : $unmatched->shift();
                $values = [
                    'label' => $opt['label'],
                    'content' => $opt['content'],
                    'is_correct' => $opt['is_correct'],
                    'sort_order' => $idx + 1,
                ];
                if ($existing) {
                    $existing->update($values);
                } else {
                    $existing = $question->options()->create($values);
                }
                $retainedIds[] = $existing->id;
            }
            $question->options()->whereNotIn('id', $retainedIds)->delete();
        });

        $question->load(['category:id,name', 'options']);
        $question->options->each->makeVisible('is_correct');

        return response()->json([
            'message' => 'Cập nhật câu hỏi thành công.',
            'question' => $question,
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $question = Question::withCount(['examQuestions', 'attemptAnswers', 'examQuestionSnapshots'])->findOrFail($id);

        if ($request->user()->isTeacher() && $question->created_by !== $request->user()->id) {
            return response()->json([
                'message' => 'Bạn chỉ có quyền xóa câu hỏi do chính mình tạo.',
            ], 403);
        }

        if ($question->attempt_answers_count > 0 || $question->exam_questions_count > 0 || $question->exam_question_snapshots_count > 0) {
            // Soft deactivate to protect exam history
            $question->update(['is_active' => false]);

            return response()->json([
                'message' => 'Câu hỏi đã từng được sử dụng trong bài thi nên đã được chuyển sang trạng thái Ẩn để bảo toàn lịch sử chấm điểm.',
            ]);
        }

        $question->delete();

        return response()->json(['message' => 'Đã xóa câu hỏi vĩnh viễn.']);
    }

    public function duplicate(Request $request, int $id): JsonResponse
    {
        $original = Question::with('options')->findOrFail($id);

        if (! $this->canView($request, $original)) {
            return response()->json(['message' => 'Không thể nhân bản câu hỏi thuộc kho cá nhân của giáo viên khác.'], 403);
        }

        $copy = DB::transaction(function () use ($original, $request) {
            $q = Question::create([
                'category_id' => $original->category_id,
                'created_by' => $request->user()->id,
                'content' => $original->content.' (Bản sao)',
                'difficulty' => $original->difficulty,
                'explanation' => $original->explanation,
                'is_active' => true,
                'visibility' => Question::VISIBILITY_PRIVATE,
                'tags' => $original->tags,
            ]);

            foreach ($original->options as $idx => $opt) {
                QuestionOption::create([
                    'question_id' => $q->id,
                    'label' => $opt->label,
                    'content' => $opt->content,
                    'is_correct' => (bool) $opt->getRawOriginal('is_correct'),
                    'sort_order' => $opt->sort_order ?? ($idx + 1),
                ]);
            }

            return $q;
        });

        $copy->load(['category:id,name', 'creator:id,full_name,role', 'options']);
        $copy->options->each->makeVisible('is_correct');

        return response()->json([
            'message' => 'Đã nhân bản câu hỏi vào kho của bạn.',
            'question' => $copy,
        ], 201);
    }

    /**
     * Owner proposes a private question to the shared school bank (or withdraws the proposal).
     */
    public function requestPublic(Request $request, int $id): JsonResponse
    {
        $question = Question::findOrFail($id);
        $user = $request->user();

        if (! $user->isAdmin() && $question->created_by !== $user->id) {
            return response()->json(['message' => 'Bạn chỉ có thể đề xuất câu hỏi do chính mình tạo.'], 403);
        }

        $withdraw = $request->boolean('withdraw');

        if ($withdraw) {
            if ($question->visibility !== Question::VISIBILITY_PENDING) {
                return response()->json(['message' => 'Câu hỏi không ở trạng thái chờ duyệt.'], 422);
            }
            $question->update(['visibility' => Question::VISIBILITY_PRIVATE]);

            return response()->json(['message' => 'Đã rút lại đề xuất, câu hỏi trở về kho cá nhân.', 'question' => $question]);
        }

        if ($question->visibility === Question::VISIBILITY_PUBLIC) {
            return response()->json(['message' => 'Câu hỏi đã thuộc kho chung của trường.'], 422);
        }

        $question->update([
            'visibility' => $user->isAdmin() ? Question::VISIBILITY_PUBLIC : Question::VISIBILITY_PENDING,
        ]);

        return response()->json([
            'message' => $user->isAdmin()
                ? 'Đã đưa câu hỏi lên kho chung.'
                : 'Đã gửi đề xuất đưa câu hỏi lên kho chung. Vui lòng chờ quản trị viên kiểm duyệt.',
            'question' => $question,
        ]);
    }

    public function bulkUpdate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'question_ids' => 'required|array|min:1',
            'question_ids.*' => 'integer|exists:questions,id',
            'category_id' => 'nullable|exists:question_categories,id',
            'difficulty' => ['nullable', Rule::enum(Difficulty::class)],
            'is_active' => 'nullable|boolean',
            'visibility' => 'nullable|in:private,pending_public,public',
            'add_tags' => 'nullable|array|max:10',
            'add_tags.*' => 'string|max:50',
        ]);

        $updates = [];
        if (! empty($validated['category_id'])) {
            $updates['category_id'] = $validated['category_id'];
        }
        if (! empty($validated['difficulty'])) {
            $updates['difficulty'] = $validated['difficulty'];
        }
        if (isset($validated['is_active'])) {
            $updates['is_active'] = $validated['is_active'];
        }
        if (! empty($validated['visibility'])) {
            $updates['visibility'] = ($validated['visibility'] === Question::VISIBILITY_PUBLIC && ! $request->user()->isAdmin())
                ? Question::VISIBILITY_PENDING
                : $validated['visibility'];
        }

        $query = Question::whereIn('id', $validated['question_ids']);
        if ($request->user()->isTeacher()) {
            $query->where('created_by', $request->user()->id);
        }

        $updatedCount = 0;
        if (! empty($updates)) {
            $updatedCount = (clone $query)->update($updates);
        }

        $newTags = $this->normaliseTags($validated['add_tags'] ?? null);
        if ($newTags) {
            $tagged = 0;
            foreach ((clone $query)->get() as $question) {
                $question->update(['tags' => $this->normaliseTags(array_merge($question->tags ?? [], $newTags))]);
                $tagged++;
            }
            $updatedCount = max($updatedCount, $tagged);
        }

        return response()->json([
            'message' => "Đã cập nhật hàng loạt {$updatedCount} câu hỏi.",
            'updated_count' => $updatedCount,
        ]);
    }

    public function bulkDelete(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'question_ids' => 'required|array|min:1',
            'question_ids.*' => 'integer|exists:questions,id',
        ]);

        $query = Question::withCount(['examQuestions', 'attemptAnswers', 'examQuestionSnapshots'])
            ->whereIn('id', $validated['question_ids']);

        if ($request->user()->isTeacher()) {
            $query->where('created_by', $request->user()->id);
        }

        $questions = $query->get();
        $deletedCount = 0;
        $hiddenCount = 0;

        foreach ($questions as $q) {
            if ($q->attempt_answers_count > 0 || $q->exam_questions_count > 0 || $q->exam_question_snapshots_count > 0) {
                $q->update(['is_active' => false]);
                $hiddenCount++;
            } else {
                $q->delete();
                $deletedCount++;
            }
        }

        return response()->json([
            'message' => "Đã xóa {$deletedCount} câu hỏi".($hiddenCount > 0 ? " và chuyển sang trạng thái Ẩn {$hiddenCount} câu đã dùng trong đề thi." : '.'),
            'deleted_count' => $deletedCount,
            'hidden_count' => $hiddenCount,
        ]);
    }

    /**
     * Student feedback on questions authored by the current teacher (admins see all).
     */
    public function feedbacks(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = QuestionFeedback::with([
            'question:id,content,created_by,category_id',
            'question.category:id,name',
            'student:id,full_name,student_code,email',
            'exam:id,title,exam_code',
            'replier:id,full_name',
        ]);

        if (! $user->isAdmin()) {
            $query->where(function ($q) use ($user) {
                $q->whereHas('question', fn ($qq) => $qq->where('created_by', $user->id))
                    ->orWhereHas('exam', fn ($qq) => $qq->where('teacher_id', $user->id));
            });
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        return response()->json($query->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->orderBy('id', 'desc')
            ->paginate($request->input('per_page', 15)));
    }

    public function replyFeedback(Request $request, int $id): JsonResponse
    {
        $feedback = QuestionFeedback::with(['question:id,created_by', 'exam:id,teacher_id'])->findOrFail($id);
        $user = $request->user();

        $isOwner = ($feedback->question && $feedback->question->created_by === $user->id)
            || ($feedback->exam && $feedback->exam->teacher_id === $user->id);

        if (! $user->isAdmin() && ! $isOwner) {
            return response()->json(['message' => 'Bạn không có quyền phản hồi báo lỗi này.'], 403);
        }

        $validated = $request->validate([
            'teacher_reply' => 'nullable|string|max:2000',
            'status' => 'required|in:pending,resolved,dismissed',
        ]);

        $feedback->update([
            'teacher_reply' => $validated['teacher_reply'] ?? $feedback->teacher_reply,
            'status' => $validated['status'],
            'replied_by' => $user->id,
        ]);

        return response()->json([
            'message' => 'Đã cập nhật phản hồi cho sinh viên.',
            'feedback' => $feedback->fresh(['student:id,full_name', 'replier:id,full_name']),
        ]);
    }
}
