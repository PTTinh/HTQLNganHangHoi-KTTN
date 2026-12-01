<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExamQuestionSnapshot extends Model
{
    protected $fillable = [
        'exam_id',
        'question_id',
        'snapshot',
    ];

    protected function casts(): array
    {
        return [
            'snapshot' => 'array',
        ];
    }

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class);
    }

    public function question(): BelongsTo
    {
        return $this->belongsTo(Question::class);
    }

    public static function buildSnapshot(Question $question): array
    {
        $question->loadMissing([
            'options' => fn ($q) => $q->orderBy('sort_order')->orderBy('id'),
        ]);

        return [
            'content' => $question->content,
            'explanation' => $question->explanation,
            'options' => $question->options
                ->sortBy(fn (QuestionOption $opt) => [(int) ($opt->sort_order ?? 0), (int) $opt->id])
                ->values()
                ->map(fn (QuestionOption $opt) => [
                    'id' => (int) $opt->id,
                    'label' => $opt->label,
                    'content' => $opt->content,
                    'is_correct' => (bool) $opt->getRawOriginal('is_correct'),
                    'sort_order' => (int) ($opt->sort_order ?? 0),
                ])
                ->all(),
        ];
    }

    /**
     * Freeze question snapshots once per (exam_id, question_id).
     * Never overwrites already-frozen snapshots for the exam.
     *
     * @param  array<int, int|string>  $questionIds
     * @return array<int, array<string, mixed>>
     */
    public static function freezeForExam(int $examId, array $questionIds): array
    {
        $uniqueIds = array_values(array_unique(array_filter(array_map('intval', $questionIds))));
        if (empty($uniqueIds)) {
            return [];
        }

        $existing = self::where('exam_id', $examId)
            ->whereIn('question_id', $uniqueIds)
            ->get()
            ->keyBy('question_id');

        $snapshots = [];
        $missingIds = [];

        foreach ($uniqueIds as $qId) {
            if ($existing->has($qId)) {
                $snapshots[$qId] = $existing->get($qId)->snapshot;
            } else {
                $missingIds[] = $qId;
            }
        }

        if (! empty($missingIds)) {
            $questions = Question::with([
                'options' => fn ($q) => $q->orderBy('sort_order')->orderBy('id'),
            ])->whereIn('id', $missingIds)->get();

            foreach ($questions as $question) {
                $snap = self::buildSnapshot($question);
                $record = self::firstOrCreate(
                    ['exam_id' => $examId, 'question_id' => $question->id],
                    ['snapshot' => $snap]
                );
                $snapshots[$question->id] = $record->snapshot;
            }
        }

        return $snapshots;
    }
}
