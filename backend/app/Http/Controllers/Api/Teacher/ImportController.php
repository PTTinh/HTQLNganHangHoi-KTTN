<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\Difficulty;
use App\Enums\ExamType;
use App\Enums\ReviewMode;
use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\DocumentImport;
use App\Models\Exam;
use App\Models\ExamClassroom;
use App\Models\ExamQuestion;
use App\Models\ExamQuestionSnapshot;
use App\Models\Question;
use App\Models\QuestionOption;
use App\Models\SystemSetting;
use App\Services\DocumentParser\DocxExtractor;
use App\Services\DocumentParser\PdfExtractor;
use App\Services\DocumentParser\QuestionTextParser;
use App\Services\ExamSubjectValidator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ImportController extends Controller
{
    public function __construct(
        protected DocxExtractor $docxExtractor,
        protected PdfExtractor $pdfExtractor,
        protected QuestionTextParser $textParser
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = DocumentImport::with('uploader:id,full_name,email')
            ->withCount('questions');

        if ($request->user()->isTeacher()) {
            $query->where('uploaded_by', $request->user()->id);
        }

        $imports = $query->orderBy('id', 'desc')->paginate(15);

        $imports->getCollection()->transform(function ($import) {
            $import->has_draft = $import->status === 'draft' && ! empty($import->draft_data);

            return $import;
        });

        return response()->json($imports);
    }

    /**
     * Reopen a saved draft in the split-screen editor.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $import = DocumentImport::findOrFail($id);

        if ($request->user()->isTeacher() && $import->uploaded_by !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không sở hữu bản bóc tách này.'], 403);
        }

        if ($import->status !== 'draft') {
            return response()->json(['message' => 'Bản bóc tách này đã được lưu vào ngân hàng hoặc bị lỗi, không thể mở lại bản nháp.'], 422);
        }

        $draftQuestions = $import->draft_data['questions'] ?? [];

        return response()->json([
            'import_id' => $import->id,
            'original_filename' => $import->original_filename,
            'file_url' => $import->file_path ? "/api/teacher/imports/{$import->id}/file" : null,
            'file_type' => $import->file_type,
            'draft_questions' => $draftQuestions,
            'total_parsed' => count($draftQuestions),
            'error_count' => count(array_filter($draftQuestions, fn ($q) => ! empty($q['has_error']))),
            'saved_at' => $import->draft_data['saved_at'] ?? null,
        ]);
    }

    /**
     * Stream the original uploaded DOCX/PDF file only to the owning teacher or an admin.
     */
    public function downloadFile(Request $request, int $id)
    {
        $import = DocumentImport::findOrFail($id);

        if ($request->user()->isTeacher() && $import->uploaded_by !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không sở hữu bản bóc tách này.'], 403);
        }

        if (! $import->file_path) {
            return response()->json(['message' => 'Không tìm thấy tệp gốc.'], 404);
        }

        $disk = null;
        if (Storage::disk('local')->exists($import->file_path)) {
            $disk = 'local';
        } elseif (Storage::disk('public')->exists($import->file_path)) {
            $disk = 'public';
        }

        if (! $disk) {
            return response()->json(['message' => 'Tệp gốc không tồn tại trên hệ thống lưu trữ.'], 404);
        }

        return Storage::disk($disk)->response($import->file_path, $import->original_filename);
    }

    /**
     * Save in-progress edits of a draft without importing questions yet.
     */
    public function saveDraft(Request $request, int $id): JsonResponse
    {
        $import = DocumentImport::findOrFail($id);

        if ($request->user()->isTeacher() && $import->uploaded_by !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không sở hữu bản bóc tách này.'], 403);
        }

        if ($import->status !== 'draft') {
            return response()->json(['message' => 'Chỉ có thể lưu nháp cho bản bóc tách chưa hoàn tất.'], 422);
        }

        $request->validate([
            'questions' => 'present|array|max:500',
            'questions.*.content' => 'nullable|string',
            'questions.*.options' => 'nullable|array',
        ]);

        // Keep the full question payload (difficulty, category, explanation...) rather than only validated keys
        $questions = array_values($request->input('questions', []));
        $draftData = [
            'questions' => $questions,
            'saved_at' => now()->toISOString(),
        ];
        if (! empty($import->draft_data['image_dir'])) {
            $draftData['image_dir'] = $import->draft_data['image_dir'];
        }

        $import->update([
            'draft_data' => $draftData,
            'parsed_count' => count($questions),
        ]);

        return response()->json(['message' => 'Đã lưu bản nháp.', 'saved_at' => $import->draft_data['saved_at']]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $import = DocumentImport::withCount('questions')->findOrFail($id);

        if ($request->user()->isTeacher() && $import->uploaded_by !== $request->user()->id) {
            return response()->json(['message' => 'Bạn không có quyền xóa bản ghi bóc tách này.'], 403);
        }

        if ($import->file_path) {
            foreach (['local', 'public'] as $diskName) {
                if (Storage::disk($diskName)->exists($import->file_path)) {
                    Storage::disk($diskName)->delete($import->file_path);
                }
            }
        }

        if ($import->questions_count === 0) {
            Storage::disk('public')->deleteDirectory("questions/{$import->id}");
            $imageDir = $import->draft_data['image_dir'] ?? null;
            if (is_string($imageDir) && preg_match('/^imp_\d+_[a-z0-9]+$/', $imageDir)) {
                Storage::disk('public')->deleteDirectory("questions/{$imageDir}");
            }
        }

        $import->delete();

        return response()->json([
            'message' => 'Đã xóa bản ghi bóc tách và dọn dẹp tệp tạm.',
        ]);
    }

    public function parse(Request $request): JsonResponse
    {
        $maxKb = (int) SystemSetting::getValue('max_upload_size_kb', config('exam.max_upload_size_kb', 15360));
        $request->validate([
            'file' => "required|file|mimes:docx,pdf|max:{$maxKb}",
        ]);

        $file = $request->file('file');
        $originalFilename = $file->getClientOriginalName();
        $ext = strtolower($file->getClientOriginalExtension());

        // Store original document on private disk so answer keys inside source files are never public
        $storedPath = $file->storeAs('imports', (string) Str::uuid().'.'.$ext, 'local');
        $absolutePath = Storage::disk('local')->path($storedPath);

        // Create import record
        $import = DocumentImport::create([
            'uploaded_by' => $request->user()->id,
            'original_filename' => $originalFilename,
            'file_path' => $storedPath,
            'file_type' => $ext,
            'status' => 'draft',
        ]);
        $imageDir = 'imp_'.$import->id.'_'.Str::lower(Str::random(16));
        $fileUrl = "/api/teacher/imports/{$import->id}/file";

        try {
            if ($ext === 'docx') {
                $blocks = $this->docxExtractor->extractBlocks($absolutePath, $imageDir);
            } else {
                $blocks = $this->pdfExtractor->extractBlocks($absolutePath);
            }

            $draftQuestions = $this->textParser->parseBlocks($blocks);

            // Persist the draft so the teacher can reopen and continue editing later
            $import->update([
                'draft_data' => [
                    'questions' => $draftQuestions,
                    'saved_at' => now()->toISOString(),
                    'image_dir' => $imageDir,
                ],
                'parsed_count' => count($draftQuestions),
            ]);

            return response()->json([
                'import_id' => $import->id,
                'original_filename' => $originalFilename,
                'file_url' => $fileUrl,
                'file_type' => $ext,
                'draft_questions' => $draftQuestions,
                'total_parsed' => count($draftQuestions),
                'error_count' => count(array_filter($draftQuestions, fn ($q) => $q['has_error'])),
            ]);
        } catch (\Throwable $e) {
            Storage::disk('public')->deleteDirectory("questions/{$imageDir}");
            $import->update(['status' => 'failed']);

            if (! $e instanceof \RuntimeException) {
                report($e);
            }

            return response()->json([
                'message' => $e instanceof \RuntimeException
                    ? 'Lỗi khi xử lý bóc tách tài liệu: '.$e->getMessage()
                    : 'Không thể xử lý bóc tách tài liệu. Vui lòng kiểm tra định dạng tệp và thử lại.',
            ], 422);
        }
    }

    public function confirm(Request $request, int $id): JsonResponse
    {
        $import = DocumentImport::findOrFail($id);

        if ($import->uploaded_by !== $request->user()->id && ! $request->user()->isAdmin()) {
            return response()->json(['message' => 'Bạn không sở hữu bản bóc tách này.'], 403);
        }

        $validated = $request->validate([
            'questions' => 'required|array|min:1',
            'questions.*.content' => 'required|string',
            'questions.*.difficulty' => ['required', Rule::enum(Difficulty::class)],
            'questions.*.category_id' => 'bail|required|integer|exists:question_categories,id',
            'questions.*.explanation' => 'nullable|string',
            'questions.*.options' => 'required|array|min:2',
            'questions.*.options.*.label' => 'required|string',
            'questions.*.options.*.content' => 'required|string',
            'questions.*.options.*.is_correct' => 'required|boolean',

            // Optional direct fixed exam creation
            'create_exam' => 'nullable|array',
            'create_exam.title' => 'required_with:create_exam|string|max:255',
            'create_exam.subject_id' => 'bail|required_with:create_exam|integer|exists:subjects,id',
            'create_exam.classroom_id' => 'nullable|exists:classrooms,id',
            'create_exam.duration_minutes' => 'required_with:create_exam|integer|min:5|max:300',
            'create_exam.start_time' => 'required_with:create_exam|date',
            'create_exam.end_time' => 'required_with:create_exam|date|after:create_exam.start_time',
            'create_exam.review_mode' => ['nullable', Rule::enum(ReviewMode::class)],
        ]);

        if (! empty($validated['create_exam']['classroom_id'])) {
            $classroom = Classroom::findOrFail($validated['create_exam']['classroom_id']);
            if ($request->user()->isTeacher() && $classroom->teacher_id !== $request->user()->id) {
                return response()->json(['message' => 'Bạn chỉ có quyền giao đề thi cho lớp học do chính mình phụ trách.'], 403);
            }
            if ((int) $classroom->subject_id !== (int) $validated['create_exam']['subject_id']) {
                throw ValidationException::withMessages([
                    'create_exam.classroom_id' => ['Lớp học được chọn không thuộc môn học của kỳ thi.'],
                ]);
            }
        }

        $createdQuestionIds = [];
        $createdExam = null;

        DB::transaction(function () use ($import, $validated, $request, &$createdQuestionIds, &$createdExam) {
            $import = DocumentImport::whereKey($import->id)->lockForUpdate()->firstOrFail();
            if ($import->status !== 'draft') {
                throw ValidationException::withMessages(['import' => 'Chỉ có thể xác nhận bản nhập nháp chưa hoàn tất.']);
            }
            if (! empty($validated['create_exam'])) {
                ExamSubjectValidator::categories($validated['create_exam']['subject_id'], $validated['questions'], 'questions');
            }
            foreach ($validated['questions'] as $idx => $question) {
                if (count(array_filter($question['options'], fn ($opt) => (bool) $opt['is_correct'])) !== 1) {
                    throw ValidationException::withMessages(["questions.{$idx}.options" => 'Câu hỏi số '.($idx + 1).' phải có đúng 1 đáp án đúng.']);
                }
            }
            foreach ($validated['questions'] as $qData) {
                $q = Question::create([
                    'category_id' => $qData['category_id'],
                    'created_by' => $request->user()->id,
                    'import_id' => $import->id,
                    'content' => $qData['content'],
                    'difficulty' => $qData['difficulty'],
                    'explanation' => $qData['explanation'] ?? null,
                    'is_active' => true,
                    'visibility' => $request->user()->isAdmin() ? Question::VISIBILITY_PUBLIC : Question::VISIBILITY_PRIVATE,
                ]);

                foreach ($qData['options'] as $sIdx => $opt) {
                    QuestionOption::create([
                        'question_id' => $q->id,
                        'label' => $opt['label'],
                        'content' => $opt['content'],
                        'is_correct' => $opt['is_correct'],
                        'sort_order' => $sIdx + 1,
                    ]);
                }

                $createdQuestionIds[] = $q->id;
            }

            // Create fixed exam if requested
            if (! empty($validated['create_exam'])) {
                $examData = $validated['create_exam'];
                $examCode = 'EX'.strtoupper(Str::random(6));

                $exam = Exam::create([
                    'teacher_id' => $request->user()->id,
                    'subject_id' => $examData['subject_id'],
                    'import_id' => $import->id,
                    'title' => $examData['title'],
                    'exam_code' => $examCode,
                    'exam_type' => ExamType::Fixed,
                    'duration_minutes' => $examData['duration_minutes'],
                    'start_time' => $examData['start_time'],
                    'end_time' => $examData['end_time'],
                    'max_attempts' => 1,
                    'violation_policy' => 'proctor_review',
                    'single_writer' => true,
                    'total_score_scale' => 10.0,
                    'shuffle_questions' => true,
                    'shuffle_options' => true,
                    'review_mode' => $examData['review_mode'] ?? ReviewMode::FullReview,
                    'max_cheat_warnings' => (int) SystemSetting::getValue('default_max_cheat_warnings', 3),
                    'status' => 'published',
                ]);

                if (! empty($examData['classroom_id'])) {
                    ExamClassroom::create([
                        'exam_id' => $exam->id,
                        'classroom_id' => $examData['classroom_id'],
                    ]);
                }

                $scorePerQuestion = 10.0 / count($createdQuestionIds);
                foreach ($createdQuestionIds as $order => $qId) {
                    ExamQuestion::create([
                        'exam_id' => $exam->id,
                        'question_id' => $qId,
                        'score' => $scorePerQuestion,
                        'order_index' => $order + 1,
                    ]);
                }

                ExamQuestionSnapshot::freezeForExam($exam->id, $createdQuestionIds);
                $createdExam = $exam;
            }

            $import->update([
                'status' => 'completed',
                'parsed_count' => count($createdQuestionIds),
                'draft_data' => null,
            ]);
        });

        return response()->json([
            'message' => 'Lưu câu hỏi thành công.',
            'imported_count' => count($createdQuestionIds),
            'exam' => $createdExam,
        ], 201);
    }
}
