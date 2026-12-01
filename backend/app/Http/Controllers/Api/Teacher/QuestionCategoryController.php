<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\QuestionCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class QuestionCategoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $subjectId = $request->input('subject_id');

        $query = QuestionCategory::withCount('questions');

        if ($subjectId) {
            $query->where('subject_id', $subjectId);
        }

        // Return tree structure
        $rootCategories = $query->whereNull('parent_id')
            ->with(['creator:id,full_name,role', 'childrenRecursive'])
            ->orderBy('name')
            ->get();

        return response()->json($rootCategories);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => 'required|exists:subjects,id',
            'parent_id' => 'nullable|exists:question_categories,id',
            'name' => 'required|string|max:200',
        ]);

        if (! empty($validated['parent_id'])) {
            $parent = QuestionCategory::findOrFail($validated['parent_id']);
            if ((int) $parent->subject_id !== (int) $validated['subject_id']) {
                return response()->json(['message' => 'Danh mục cha phải thuộc cùng môn học.'], 422);
            }
        }

        $validated['created_by'] = $request->user()->id;

        $category = QuestionCategory::create($validated);
        $category->loadCount('questions');

        return response()->json([
            'message' => 'Tạo danh mục câu hỏi thành công.',
            'category' => $category,
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $category = QuestionCategory::findOrFail($id);

        if ($request->user()->isTeacher() && $category->created_by !== $request->user()->id) {
            return response()->json(['message' => 'Bạn chỉ có quyền chỉnh sửa danh mục do chính mình tạo.'], 403);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:200',
            'parent_id' => 'nullable|exists:question_categories,id',
        ]);

        if (! empty($validated['parent_id'])) {
            $parentId = (int) $validated['parent_id'];
            if ($parentId === $id) {
                return response()->json(['message' => 'Không thể đặt danh mục làm cha của chính nó.'], 422);
            }
            $parent = QuestionCategory::findOrFail($parentId);
            if ((int) $parent->subject_id !== (int) $category->subject_id) {
                return response()->json(['message' => 'Danh mục cha phải thuộc cùng môn học.'], 422);
            }
            if (in_array($parentId, $category->getAllDescendantIds(), true)) {
                return response()->json(['message' => 'Không thể đặt danh mục con làm cha của danh mục hiện tại.'], 422);
            }
        }

        $category->update($validated);

        return response()->json([
            'message' => 'Cập nhật danh mục thành công.',
            'category' => $category,
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $category = QuestionCategory::withCount(['questions', 'children'])->findOrFail($id);

        if ($request->user()->isTeacher() && $category->created_by !== $request->user()->id) {
            return response()->json(['message' => 'Bạn chỉ có quyền xóa danh mục do chính mình tạo.'], 403);
        }

        if ($category->questions_count > 0) {
            return response()->json([
                'message' => 'Không thể xóa danh mục đang chứa ' . $category->questions_count . ' câu hỏi.',
            ], 422);
        }

        if ($category->children_count > 0) {
            return response()->json([
                'message' => 'Không thể xóa danh mục đang có danh mục con.',
            ], 422);
        }

        $category->delete();

        return response()->json(['message' => 'Đã xóa danh mục thành công.']);
    }
}

