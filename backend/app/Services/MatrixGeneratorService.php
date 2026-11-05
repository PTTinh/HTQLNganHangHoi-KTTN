<?php

namespace App\Services;

use App\Models\Question;
use App\Models\QuestionCategory;
use Illuminate\Validation\ValidationException;

class MatrixGeneratorService
{
    /**
     * Check availability of questions for each matrix row.
     *
     * @param array $matrixRows Array of ['category_id', 'difficulty', 'question_count', 'score_per_question']
     * @return array ['is_valid' => bool, 'rows' => array, 'total_questions' => int, 'total_score' => float]
     */
    public function checkAvailability(array $matrixRows): array
    {
        $checkedRows = [];
        $isValid = true;
        $totalQuestions = 0;
        $totalScore = 0.0;

        foreach ($matrixRows as $row) {
            $catId = (int) $row['category_id'];
            $diff = is_object($row['difficulty']) ? $row['difficulty']->value : (string) $row['difficulty'];
            $reqCount = (int) $row['question_count'];
            $score = (float) ($row['score_per_question'] ?? 0);

            $category = QuestionCategory::find($catId);
            $catIds = $category ? $category->getAllDescendantIds() : [$catId];

            $availableCount = Question::whereIn('category_id', $catIds)
                ->where('difficulty', $diff)
                ->where('is_active', true)
                ->count();

            $rowValid = ($availableCount >= $reqCount);
            if (!$rowValid) {
                $isValid = false;
            }

            $totalQuestions += $reqCount;
            $totalScore += ($reqCount * $score);

            $checkedRows[] = [
                'category_id' => $catId,
                'category_name' => $category?->name ?? 'Không xác định',
                'difficulty' => $diff,
                'required_count' => $reqCount,
                'available_count' => $availableCount,
                'score_per_question' => $score,
                'is_ok' => $rowValid,
            ];
        }

        return [
            'is_valid' => $isValid,
            'rows' => $checkedRows,
            'total_questions' => $totalQuestions,
            'total_score' => round($totalScore, 2),
        ];
    }

    /**
     * Pick questions according to matrix rows for a student attempt.
     *
     * @param array $matrixRows Array of ExamMatrix or array
     * @return array Array of ['question_id' => int, 'score' => float]
     */
    public function pick(array $matrixRows): array
    {
        $picked = [];
        $usedIds = [];

        foreach ($matrixRows as $row) {
            $catId = is_array($row) ? $row['category_id'] : $row->category_id;
            $diff = is_array($row)
                ? (is_object($row['difficulty']) ? $row['difficulty']->value : $row['difficulty'])
                : $row->difficulty->value;
            $count = is_array($row) ? (int) $row['question_count'] : (int) $row->question_count;
            $score = is_array($row) ? (float) $row['score_per_question'] : (float) $row->score_per_question;

            $category = QuestionCategory::find($catId);
            $catIds = $category ? $category->getAllDescendantIds() : [$catId];

            $questions = Question::whereIn('category_id', $catIds)
                ->where('difficulty', $diff)
                ->where('is_active', true)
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

            foreach ($questions as $qId) {
                $usedIds[] = $qId;
                $picked[] = [
                    'question_id' => $qId,
                    'score' => $score,
                ];
            }
        }

        return $picked;
    }
}

