<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttemptAnswer extends Model
{
    use HasFactory;

    public $timestamps = false; // We use updated_at manually for auto-save

    protected $fillable = [
        'attempt_id',
        'question_id',
        'question_order',
        'options_order',
        'selected_option_id',
        'is_flagged',
        'max_score',
        'is_correct',
        'score_earned',
        'updated_at',
    ];

    protected function casts(): array
    {
        return [
            'options_order' => 'array',
            'is_flagged' => 'boolean',
            'is_correct' => 'boolean',
            'max_score' => 'float',
            'score_earned' => 'float',
            'question_order' => 'integer',
            'updated_at' => 'datetime',
        ];
    }

    public function attempt(): BelongsTo
    {
        return $this->belongsTo(ExamAttempt::class, 'attempt_id');
    }

    public function question(): BelongsTo
    {
        return $this->belongsTo(Question::class, 'question_id');
    }

    public function selectedOption(): BelongsTo
    {
        return $this->belongsTo(QuestionOption::class, 'selected_option_id');
    }
}

