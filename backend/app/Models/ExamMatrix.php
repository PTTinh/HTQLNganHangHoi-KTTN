<?php

namespace App\Models;

use App\Enums\Difficulty;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExamMatrix extends Model
{
    use HasFactory;

    protected $fillable = [
        'exam_id',
        'category_id',
        'difficulty',
        'question_count',
        'score_per_question',
    ];

    protected function casts(): array
    {
        return [
            'difficulty' => Difficulty::class,
            'question_count' => 'integer',
            'score_per_question' => 'float',
        ];
    }

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(QuestionCategory::class, 'category_id');
    }
}

