<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\AttemptStatus;
use App\Enums\ReviewMode;
use App\Http\Controllers\Controller;
use App\Models\AttemptAnswer;
use App\Models\ExamAttempt;
use App\Models\StudentPracticeDeck;
use App\Models\SystemSetting;
use App\Services\DocumentParser\DocxExtractor;
use App\Services\DocumentParser\PdfExtractor;
use App\Services\DocumentParser\QuestionTextParser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PracticeController extends Controller
{
    public function __construct(
        protected DocxExtractor $docxExtractor,
        protected PdfExtractor $pdfExtractor,
        protected QuestionTextParser $textParser
    ) {}

    // ================= SỔ TAY CÂU HỎI SAI (MISTAKE NOTEBOOK) =================

    public function mistakes(Request $request): JsonResponse
    {
        $studentId = $request->user()->id;

        // Fetch completed attempts by this student
        $attempts = ExamAttempt::with(['exam:id,title,exam_code,status,review_mode,end_time,subject_id', 'exam.subject:id,code,name'])
            ->notCancelled()
            ->where('student_id', $studentId)
            ->whereIn('status', [AttemptStatus::Submitted, AttemptStatus::AutoSubmitted, AttemptStatus::Violated])
            ->get();

        // Filter to attempts where review is permitted
        $reviewableAttemptIds = $attempts->filter(function ($att) {
            $exam = $att->exam;
            if (! $exam) {
                return false;
            }
            if ($exam->review_mode === ReviewMode::FullReview) {
                return true;
            }
            if ($exam->review_mode === ReviewMode::AfterClosed) {
                return $exam->canRevealAfterClosedReview();
            }

            return false;
        })->pluck('id')->all();

        if (empty($reviewableAttemptIds)) {
            return response()->json([
                'total_mistakes' => 0,
                'mistakes' => [],
            ]);
        }

        // Fetch incorrect answers
        $wrongAnswers = AttemptAnswer::with([
            'question.options',
            'question.category:id,name,subject_id',
            'question.category.subject:id,code,name',
            'attempt.exam:id,title,exam_code',
        ])
            ->whereIn('attempt_id', $reviewableAttemptIds)
            ->where('is_correct', false)
            ->get();

        // Group by question_id so the student sees unique questions with failure count
        $grouped = $wrongAnswers->groupBy('question_id');
        $mistakes = [];

        foreach ($grouped as $qId => $answers) {
            $first = $answers->first();
            $q = $first->question;
            if (! $q) {
                continue;
            }

            // Expose is_correct on options for review
            $q->options->each->makeVisible('is_correct');

            $lastAnswer = $answers->sortByDesc('id')->first();
            $snap = is_array($lastAnswer->question_snapshot) && ! empty($lastAnswer->question_snapshot)
                ? $lastAnswer->question_snapshot
                : null;

            $options = $snap
                ? collect($snap['options'] ?? [])->map(fn ($o) => [
                    'id' => (int) ($o['id'] ?? 0),
                    'label' => $o['label'] ?? '',
                    'content' => $o['content'] ?? '',
                    'is_correct' => (bool) ($o['is_correct'] ?? false),
                ])->values()->all()
                : $q->options->map(fn ($o) => [
                    'id' => $o->id,
                    'label' => $o->label,
                    'content' => $o->content,
                    'is_correct' => (bool) $o->is_correct,
                ])->values()->all();

            $mistakes[] = [
                'question_id' => $q->id,
                'content' => $snap['content'] ?? $q->content,
                'difficulty' => $q->difficulty?->value,
                'explanation' => $snap ? ($snap['explanation'] ?? null) : $q->explanation,
                'subject' => $q->category?->subject?->name ?? 'Môn chung',
                'subject_id' => $q->category?->subject_id,
                'category' => $q->category?->name ?? '---',
                'fail_count' => $answers->count(),
                'last_exam' => $lastAnswer->attempt?->exam?->title ?? '---',
                'last_selected_option_id' => $lastAnswer->selected_option_id,
                'options' => $options,
            ];
        }

        // Optional filter by subject_id
        if ($subjectId = $request->input('subject_id')) {
            $mistakes = array_values(array_filter($mistakes, fn ($m) => (int) ($m['subject_id'] ?? 0) === (int) $subjectId));
        }

        return response()->json([
            'total_mistakes' => count($mistakes),
            'mistakes' => $mistakes,
        ]);
    }

    // ================= TỰ TẠO ĐỀ TỪ FILE WORD/PDF =================

    public function parseFile(Request $request): JsonResponse
    {
        $enabled = SystemSetting::getValue('student_practice_enabled', true);
        if (! $enabled) {
            return response()->json(['message' => 'Tính năng tự tạo đề ôn tập bằng file tạm thời bị quản trị viên khóa.'], 403);
        }

        $maxKb = (int) SystemSetting::getValue('max_upload_size_kb', config('exam.max_upload_size_kb', 15360));
        $request->validate([
            'file' => "required|file|mimes:docx,pdf|max:{$maxKb}",
        ]);

        $file = $request->file('file');
        $originalFilename = $file->getClientOriginalName();
        $ext = strtolower($file->getClientOriginalExtension());

        $storedPath = $file->storeAs('practice_tmp', uniqid('prac_').'.'.$ext, 'public');
        $absolutePath = Storage::disk('public')->path($storedPath);
        $practiceDir = 'practice_'.$request->user()->id.'_'.(string) Str::uuid();

        try {
            if ($ext === 'docx') {
                $blocks = $this->docxExtractor->extractBlocks($absolutePath, $practiceDir);
            } else {
                $blocks = $this->pdfExtractor->extractBlocks($absolutePath);
            }

            $draftQuestions = $this->textParser->parseBlocks($blocks);

            // Clean up temporary upload file
            Storage::disk('public')->delete($storedPath);

            return response()->json([
                'original_filename' => $originalFilename,
                'file_type' => $ext,
                'draft_questions' => $draftQuestions,
                'total_parsed' => count($draftQuestions),
                'error_count' => count(array_filter($draftQuestions, fn ($q) => ! empty($q['has_error']))),
            ]);
        } catch (\Throwable $e) {
            Storage::disk('public')->delete($storedPath);
            Storage::disk('public')->deleteDirectory("questions/{$practiceDir}");

            if (! $e instanceof \RuntimeException) {
                report($e);
            }

            return response()->json([
                'message' => $e instanceof \RuntimeException
                    ? 'Lỗi khi bóc tách tệp: '.$e->getMessage()
                    : 'Không thể bóc tách tệp ôn tập. Vui lòng kiểm tra định dạng tệp và thử lại.',
            ], 422);
        }
    }

    // ================= PRACTICE DECKS CRUD & QUIZ =================

    public function indexDecks(Request $request): JsonResponse
    {
        $studentId = $request->user()->id;
        $search = $request->validate(['search' => 'nullable|string|max:255'])['search'] ?? '';
        $query = StudentPracticeDeck::where('student_id', $studentId);

        if ($search !== '') {
            $pattern = '%'.strtr($search, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $query->where(function ($decks) use ($pattern) {
                $decks->whereRaw("title LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("original_filename LIKE ? ESCAPE '!'", [$pattern]);
            });
        }

        return response()->json($query->orderByDesc('id')->paginate($request->input('per_page', 10)));
    }

    public function storeDeck(Request $request): JsonResponse
    {
        $studentId = $request->user()->id;

        $validated = $this->validateDeckPayload($request);
        if ($validated instanceof JsonResponse) {
            return $validated;
        }

        $deck = StudentPracticeDeck::create([
            'student_id' => $studentId,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'original_filename' => $validated['original_filename'] ?? null,
            'questions_json' => collect($validated['questions'])->values()
                ->map(fn ($q, $idx) => array_merge($q, ['question_idx' => $idx]))->all(),
            'question_count' => count($validated['questions']),
            'attempts_count' => 0,
        ]);

        return response()->json([
            'message' => 'Lưu bộ đề ôn tập thành công.',
            'deck' => $deck,
        ], 201);
    }

    public function updateDeck(Request $request, int $id): JsonResponse
    {
        $studentId = $request->user()->id;
        $deck = StudentPracticeDeck::where('student_id', $studentId)->findOrFail($id);

        $validated = $this->validateDeckPayload($request);
        if ($validated instanceof JsonResponse) {
            return $validated;
        }

        $oldImageDirs = $this->extractPracticeImageDirs($deck->questions_json ?? [], $studentId);

        $deck->update([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'questions_json' => collect($validated['questions'])->values()
                ->map(fn ($q, $idx) => array_merge($q, ['question_idx' => $idx]))->all(),
            'question_count' => count($validated['questions']),
        ]);

        $newImageDirs = $this->extractPracticeImageDirs($deck->questions_json ?? [], $studentId);
        $removedDirs = array_diff($oldImageDirs, $newImageDirs);
        if (! empty($removedDirs)) {
            $this->cleanupUnusedPracticeImageDirs($studentId, $removedDirs, $deck->id);
        }

        return response()->json([
            'message' => 'Cập nhật bộ đề ôn tập thành công.',
            'deck' => $deck->fresh(),
        ]);
    }

    private function validateDeckPayload(Request $request): array|JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'original_filename' => 'nullable|string|max:255',
            'questions' => 'required|array|min:1',
            'questions.*.content' => 'required|string',
            'questions.*.options' => 'required|array|min:2',
            'questions.*.options.*.label' => 'required|string|max:10',
            'questions.*.options.*.content' => 'required|string',
            'questions.*.options.*.is_correct' => 'required|boolean',
            'questions.*.explanation' => 'nullable|string',
        ]);

        foreach ($validated['questions'] as $idx => &$question) {
            $normalizedOptions = [];
            $seenLabels = [];
            foreach ($question['options'] as $opt) {
                $label = mb_strtoupper(trim($opt['label']));
                if (in_array($label, $seenLabels, true)) {
                    return response()->json([
                        'message' => 'Câu hỏi số '.($idx + 1).' có nhãn phương án '.$label.' bị trùng.',
                    ], 422);
                }
                $seenLabels[] = $label;
                $normalizedOptions[] = [
                    'label' => $label,
                    'content' => $opt['content'],
                    'is_correct' => (bool) $opt['is_correct'],
                ];
            }
            $question['options'] = $normalizedOptions;

            if (count(array_filter($question['options'], fn ($opt) => $opt['is_correct'])) !== 1) {
                return response()->json(['message' => 'Câu hỏi số '.($idx + 1).' phải có đúng 1 đáp án đúng.'], 422);
            }
        }
        unset($question);

        return $validated;
    }

    public function showDeck(Request $request, int $id): JsonResponse
    {
        $studentId = $request->user()->id;
        $deck = StudentPracticeDeck::where('student_id', $studentId)->findOrFail($id);

        $shuffle = $request->boolean('shuffle', false);
        $questions = array_map(fn ($q, $idx) => array_merge($q, ['question_idx' => $q['question_idx'] ?? $idx]), $deck->questions_json, array_keys($deck->questions_json));

        if ($shuffle) {
            shuffle($questions);
            foreach ($questions as &$q) {
                if (! empty($q['options']) && is_array($q['options'])) {
                    shuffle($q['options']);
                }
            }
            unset($q);
        }

        return response()->json([
            'deck' => $deck,
            'questions' => $questions,
        ]);
    }

    public function submitDeck(Request $request, int $id): JsonResponse
    {
        $studentId = $request->user()->id;
        $deck = StudentPracticeDeck::where('student_id', $studentId)->findOrFail($id);

        $validated = $request->validate([
            'answers' => 'required|array', // array of { question_idx: int, selected_label: string }
        ]);

        $userAnswers = collect($validated['answers'])->keyBy('question_idx');
        $questions = $deck->questions_json;

        $total = count($questions);
        $correctCount = 0;
        $evaluated = [];

        foreach ($questions as $idx => $q) {
            $qIdx = $q['question_idx'] ?? $idx;
            $userAns = $userAnswers->get($qIdx);
            $selectedLabel = $userAns['selected_label'] ?? null;

            // Find correct option label
            $correctOption = collect($q['options'] ?? [])->firstWhere('is_correct', true);
            $correctLabel = $correctOption['label'] ?? null;

            $isCorrect = ($selectedLabel !== null && $correctLabel !== null && $selectedLabel === $correctLabel);
            if ($isCorrect) {
                $correctCount++;
            }

            $evaluated[] = [
                'question_idx' => $qIdx,
                'content' => $q['content'],
                'options' => $q['options'],
                'explanation' => $q['explanation'] ?? '',
                'selected_label' => $selectedLabel,
                'correct_label' => $correctLabel,
                'is_correct' => $isCorrect,
            ];
        }

        $score = $total > 0 ? round(($correctCount / $total) * 10, 2) : 0;

        // Update deck stats
        $deck->increment('attempts_count');
        $best = ($deck->best_score === null) ? $score : max($deck->best_score, $score);
        $deck->update([
            'last_score' => $score,
            'best_score' => $best,
        ]);

        return response()->json([
            'score' => $score,
            'scale' => 10.0,
            'correct_count' => $correctCount,
            'total_questions' => $total,
            'evaluated' => $evaluated,
            'best_score' => $deck->best_score,
            'attempts_count' => $deck->attempts_count,
        ]);
    }

    public function destroyDeck(Request $request, int $id): JsonResponse
    {
        $studentId = $request->user()->id;
        $deck = StudentPracticeDeck::where('student_id', $studentId)->findOrFail($id);
        $imageDirs = $this->extractPracticeImageDirs($deck->questions_json ?? [], $studentId);

        $deck->delete();

        if (! empty($imageDirs)) {
            $this->cleanupUnusedPracticeImageDirs($studentId, $imageDirs);
        }

        return response()->json(['message' => 'Đã xóa bộ đề ôn tập thành công.']);
    }

    /**
     * Extract temporary practice image subdirectories belonging to this student from question/option HTML.
     *
     * @return array<int, string>
     */
    private function extractPracticeImageDirs(array $questions, int $studentId): array
    {
        $dirs = [];
        $pattern = '#/storage/questions/(practice_'.preg_quote((string) $studentId, '#').'_[A-Za-z0-9\-]+)/#';

        foreach ($questions as $question) {
            $texts = [
                (string) ($question['content'] ?? ''),
                (string) ($question['explanation'] ?? ''),
            ];
            foreach ($question['options'] ?? [] as $option) {
                $texts[] = (string) ($option['content'] ?? '');
            }
            foreach ($texts as $text) {
                if (preg_match_all($pattern, $text, $matches)) {
                    foreach ($matches[1] as $dir) {
                        $dirs[$dir] = true;
                    }
                }
            }
        }

        return array_keys($dirs);
    }

    /**
     * Delete extracted practice image folders on the public disk if no remaining deck references them.
     *
     * @param  array<int, string>  $candidateDirs
     */
    private function cleanupUnusedPracticeImageDirs(int $studentId, array $candidateDirs, ?int $excludeDeckId = null): void
    {
        $otherDecks = StudentPracticeDeck::where('student_id', $studentId)
            ->when($excludeDeckId !== null, fn ($q) => $q->where('id', '!=', $excludeDeckId))
            ->get(['questions_json']);

        $stillUsed = [];
        foreach ($otherDecks as $other) {
            foreach ($this->extractPracticeImageDirs($other->questions_json ?? [], $studentId) as $dir) {
                $stillUsed[$dir] = true;
            }
        }

        foreach ($candidateDirs as $dir) {
            if (! isset($stillUsed[$dir])) {
                Storage::disk('public')->deleteDirectory("questions/{$dir}");
            }
        }
    }
}
