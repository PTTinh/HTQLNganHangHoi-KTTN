<?php

namespace App\Services;

use App\Models\Question;
use App\Models\QuestionCategory;
use Illuminate\Validation\ValidationException;

class MatrixGeneratorService
{
    private function orderedRows(array $rows, ?int $ownerId): array
    {
        $prepared = [];
        foreach (array_values($rows) as $index => $row) {
            $category = QuestionCategory::find($row['category_id']);
            $catIds = $category ? $category->getAllDescendantIds() : [$row['category_id']];
            $difficulty = $row['difficulty'];
            $available = Question::whereIn('category_id', $catIds)
                ->where('difficulty', is_object($difficulty) ? $difficulty->value : $difficulty)
                ->where('is_active', true)->usableBy($ownerId)->count();
            $prepared[] = compact('index', 'row', 'catIds', 'available');
        }
        usort($prepared, fn ($a, $b) => [count($a['catIds']), $a['available'], $a['index']] <=> [count($b['catIds']), $b['available'], $b['index']]);

        return $prepared;
    }

    /**
     * Check availability of questions for each matrix row.
     *
     * @param  array  $matrixRows  Array of ['category_id', 'difficulty', 'question_count', 'score_per_question']
     * @return array ['is_valid' => bool, 'rows' => array, 'total_questions' => int, 'total_score' => float]
     */
    public function checkAvailability(array $matrixRows, ?int $ownerId = null): array
    {
        $checkedRows = [];
        $isValid = true;
        $totalQuestions = 0;
        $totalScore = 0.0;
        $simulatedUsedIds = [];

        foreach ($this->orderedRows($matrixRows, $ownerId) as $prepared) {
            $row = $prepared['row'];
            $catId = (int) $row['category_id'];
            $diff = is_object($row['difficulty']) ? $row['difficulty']->value : (string) $row['difficulty'];
            $reqCount = (int) $row['question_count'];
            $score = (float) ($row['score_per_question'] ?? 0);

            $category = QuestionCategory::find($catId);
            $catIds = $prepared['catIds'];

            $matchingIds = Question::whereIn('category_id', $catIds)
                ->where('difficulty', $diff)
                ->where('is_active', true)
                ->usableBy($ownerId)
                ->whereNotIn('id', $simulatedUsedIds)
                ->pluck('id')
                ->all();

            $availableCount = count($matchingIds);
            $rowValid = ($availableCount >= $reqCount);
            if (! $rowValid) {
                $isValid = false;
            }

            // Reserve up to reqCount IDs so overlapping parent/child rows don't double-count questions
            $reserved = array_slice($matchingIds, 0, $reqCount);
            $simulatedUsedIds = array_merge($simulatedUsedIds, $reserved);

            $totalQuestions += $reqCount;
            $totalScore += ($reqCount * $score);

            $checkedRows[$prepared['index']] = [
                'category_id' => $catId,
                'category_name' => $category?->name ?? 'Không xác định',
                'difficulty' => $diff,
                'required_count' => $reqCount,
                'available_count' => $availableCount,
                'score_per_question' => $score,
                'is_ok' => $rowValid,
            ];
        }

        ksort($checkedRows);

        return [
            'is_valid' => $isValid,
            'rows' => array_values($checkedRows),
            'total_questions' => $totalQuestions,
            'total_score' => round($totalScore, 2),
        ];
    }

    /**
     * Pick questions according to matrix rows for a student attempt.
     *
     * @param  array  $matrixRows  Array of ExamMatrix or array
     * @return array Array of ['question_id' => int, 'score' => float]
     */
    public function pick(array $matrixRows, ?int $ownerId = null): array
    {
        $picked = [];
        $usedIds = [];

        foreach ($this->orderedRows($matrixRows, $ownerId) as $prepared) {
            $row = $prepared['row'];
            $catId = is_array($row) ? $row['category_id'] : $row->category_id;
            $diff = is_array($row)
                ? (is_object($row['difficulty']) ? $row['difficulty']->value : $row['difficulty'])
                : $row->difficulty->value;
            $count = is_array($row) ? (int) $row['question_count'] : (int) $row->question_count;
            $score = is_array($row) ? (float) $row['score_per_question'] : (float) $row->score_per_question;

            $catIds = $prepared['catIds'];

            $questions = Question::whereIn('category_id', $catIds)
                ->where('difficulty', $diff)
                ->where('is_active', true)
                ->usableBy($ownerId)
                ->whereNotIn('id', $usedIds)
                ->inRandomOrder()
                ->limit($count)
                ->pluck('id')
                ->all();

            if (count($questions) < $count) {
                throw ValidationException::withMessages([
                    'matrix' => ["Ngân hàng câu hỏi không đủ số lượng câu hỏi cho danh mục ID {$catId} mức độ {$diff}."],
                ]);
            }

            $picked[$prepared['index']] = [];
            foreach ($questions as $qId) {
                $usedIds[] = $qId;
                $picked[$prepared['index']][] = [
                    'question_id' => $qId,
                    'score' => $score,
                ];
            }
        }

        ksort($picked);

        return array_merge([], ...array_values($picked));
    }
}
