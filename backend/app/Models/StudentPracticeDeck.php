<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentPracticeDeck extends Model
{
    protected $fillable = [
        'student_id',
        'title',
        'description',
        'original_filename',
        'questions_json',
        'question_count',
        'attempts_count',
        'best_score',
        'last_score',
    ];

    protected function casts(): array
    {
        return [
            'questions_json' => 'array',
            'question_count' => 'integer',
            'attempts_count' => 'integer',
            'best_score' => 'float',
            'last_score' => 'float',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
