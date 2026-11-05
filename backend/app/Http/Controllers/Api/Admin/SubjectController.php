<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SubjectController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Subject::withCount(['classrooms', 'questionCategories', 'exams']);

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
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
            'code' => 'required|string|max:30|unique:subjects,code',
            'name' => 'required|string|max:150',
            'description' => 'nullable|string',
        ]);

        $subject = Subject::create($validated);

        return response()->json([
            'message' => 'Tạo môn học thành công.',
            'subject' => $subject,
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $subject = Subject::withCount(['classrooms', 'questionCategories', 'exams'])->findOrFail($id);
        return response()->json($subject);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $subject = Subject::findOrFail($id);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:30', Rule::unique('subjects', 'code')->ignore($subject->id)],
            'name' => 'required|string|max:150',
            'description' => 'nullable|string',
        ]);

        $subject->update($validated);

        return response()->json([
            'message' => 'Cập nhật môn học thành công.',
            'subject' => $subject,
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        $subject = Subject::withCount(['classrooms', 'questionCategories', 'exams'])->findOrFail($id);

        if ($subject->classrooms_count > 0 || $subject->question_categories_count > 0 || $subject->exams_count > 0) {
            return response()->json([
                'message' => 'Không thể xóa môn học đang có dữ liệu lớp học, ngân hàng câu hỏi hoặc kỳ thi liên kết.',
            ], 422);
        }

        $subject->delete();

        return response()->json(['message' => 'Đã xóa môn học thành công.']);
    }
}

