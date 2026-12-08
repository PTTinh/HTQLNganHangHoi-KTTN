<?php

namespace App\Services;

use App\Models\Question;
use App\Models\QuestionCategory;
use Illuminate\Validation\ValidationException;

class ExamSubjectValidator
{
    public static function questions(int $subjectId, array $rows): void
    {
        $allowed = Question::query()
            ->join('question_categories', 'question_categories.id', '=', 'questions.category_id')
            ->where('question_categories.subject_id', $subjectId)
            ->whereIn('questions.id', array_column($rows, 'question_id'))
            ->sharedLock()->pluck('questions.id')->all();

        self::checkRows($rows, $allowed, 'questions', 'question_id');
    }

    public static function categories(int $subjectId, array $rows, string $group): void
    {
        $allowed = QuestionCategory::where('subject_id', $subjectId)
            ->whereIn('id', array_column($rows, 'category_id'))
            ->sharedLock()->pluck('id')->all();

        self::checkRows($rows, $allowed, $group, 'category_id');
    }

    private static function checkRows(array $rows, array $allowed, string $group, string $field): void
    {
        $ids = array_flip($allowed);
        $errors = [];
        $position = 0;
        foreach ($rows as $index => $row) {
            $position++;
            if (! isset($ids[(int) $row[$field]])) {
                $label = $group === 'matrices' ? 'Dòng ma trận' : 'Câu hỏi';
                $errors["{$group}.{$index}.{$field}"] = "{$label} số {$position} không thuộc môn học của đề thi.";
            }
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }
    }
}
