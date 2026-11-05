<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\Difficulty;
use App\Http\Controllers\Controller;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\QuestionOption;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class QuestionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Question::with(['category:id,name,subject_id', 'options']);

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
            'options' => 'required|array|min:2|max:6',
            'options.*.label' => 'required|string|max:2',
            'options.*.content' => 'required|string',
            'options.*.is_correct' => 'required|boolean',
        ]);

        $correctCount = count(array_filter($validated['options'], fn ($o) => !empty($o['is_correct'])));
        if ($correctCount !== 1) {
            return response()->json(['message' => 'Câu hỏi phải có đúng 1 đáp án đúng.'], 422);
        }

        $question = DB::transaction(function () use ($validated, $request) {
            $q = Question::create([
                'category_id' => $validated['category_id'],
                'created_by' => $request->user()->id,
                'content' => $validated['content'],
                'difficulty' => $validated['difficulty'],
                'explanation' => $validated['explanation'] ?? null,
                'is_active' => $validated['is_active'] ?? true,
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

    public function show(int $id): JsonResponse
    {
        $question = Question::with(['category', 'options'])->findOrFail($id);
        $question->options->each->makeVisible('is_correct');

        return response()->json($question);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $question = Question::findOrFail($id);

        $validated = $request->validate([
            'category_id' => 'required|exists:question_categories,id',
            'content' => 'required|string',
            'difficulty' => ['required', Rule::enum(Difficulty::class)],
            'explanation' => 'nullable|string',
            'is_active' => 'boolean',
            'options' => 'required|array|min:2|max:6',
            'options.*.id' => 'nullable|integer',
            'options.*.label' => 'required|string|max:2',
            'options.*.content' => 'required|string',
            'options.*.is_correct' => 'required|boolean',
        ]);

        $correctCount = count(array_filter($validated['options'], fn ($o) => !empty($o['is_correct'])));
        if ($correctCount !== 1) {
            return response()->json(['message' => 'Câu hỏi phải có đúng 1 đáp án đúng.'], 422);
        }

        DB::transaction(function () use ($question, $validated) {
            $question->update([
                'category_id' => $validated['category_id'],
                'content' => $validated['content'],
                'difficulty' => $validated['difficulty'],
                'explanation' => $validated['explanation'] ?? null,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            // Sync options: keep or delete and recreate
            $question->options()->delete();
            foreach ($validated['options'] as $idx => $opt) {
                QuestionOption::create([
                    'question_id' => $question->id,
                    'label' => $opt['label'],
                    'content' => $opt['content'],
                    'is_correct' => $opt['is_correct'],
                    'sort_order' => $idx + 1,
                ]);
            }
        });

        $question->load(['category:id,name', 'options']);
        $question->options->each->makeVisible('is_correct');

        return response()->json([
            'message' => 'Cập nhật câu hỏi thành công.',
            'question' => $question,
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        $question = Question::withCount(['examQuestions', 'attemptAnswers'])->findOrFail($id);

        if ($question->attempt_answers_count > 0 || $question->exam_questions_count > 0) {
            // Soft deactivate to protect exam history
            $question->update(['is_active' => false]);
            return response()->json([
                'message' => 'Câu hỏi đã từng được sử dụng trong bài thi nên đã được chuyển sang trạng thái Ẩn để bảo toàn lịch sử chấm điểm.',
            ]);
        }

        $question->delete();

        return response()->json(['message' => 'Đã xóa câu hỏi vĩnh viễn.']);
    }

    public function bulkUpdate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'question_ids' => 'required|array|min:1',
            'question_ids.*' => 'integer|exists:questions,id',
            'category_id' => 'nullable|exists:question_categories,id',
            'difficulty' => ['nullable', Rule::enum(Difficulty::class)],
            'is_active' => 'nullable|boolean',
        ]);

        $updates = [];
        if (!empty($validated['category_id'])) {
            $updates['category_id'] = $validated['category_id'];
        }
        if (!empty($validated['difficulty'])) {
            $updates['difficulty'] = $validated['difficulty'];
        }
        if (isset($validated['is_active'])) {
            $updates['is_active'] = $validated['is_active'];
        }

        if (!empty($updates)) {
            Question::whereIn('id', $validated['question_ids'])->update($updates);
        }

        return response()->json([
            'message' => 'Cập nhật hàng loạt câu hỏi thành công.',
            'updated_count' => count($validated['question_ids']),
        ]);
    }
}

