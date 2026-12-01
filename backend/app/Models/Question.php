<?php

namespace App\Models;

use App\Enums\Difficulty;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Question extends Model
{
    use HasFactory;

    protected $fillable = [
        'category_id',
        'created_by',
        'import_id',
        'content',
        'difficulty',
        'explanation',
        'is_active',
        'visibility',
        'tags',
    ];

    public const VISIBILITY_PRIVATE = 'private';

    public const VISIBILITY_PENDING = 'pending_public';

    public const VISIBILITY_PUBLIC = 'public';

    protected function casts(): array
    {
        return [
            'difficulty' => Difficulty::class,
            'is_active' => 'boolean',
            'tags' => 'array',
        ];
    }

    /**
     * Questions a given user may use: public/pending ones plus the user's own private questions.
     */
    public function scopeUsableBy($query, ?int $userId)
    {
        return $query->where(function ($q) use ($userId) {
            $q->where('visibility', self::VISIBILITY_PUBLIC);
            if ($userId) {
                $q->orWhere('created_by', $userId);
            }
        });
    }

    public function feedbacks(): HasMany
    {
        return $this->hasMany(QuestionFeedback::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(QuestionCategory::class, 'category_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function import(): BelongsTo
    {
        return $this->belongsTo(DocumentImport::class, 'import_id');
    }

    public function options(): HasMany
    {
        return $this->hasMany(QuestionOption::class)->orderBy('sort_order');
    }

    public function examQuestions(): HasMany
    {
        return $this->hasMany(ExamQuestion::class);
    }

    public function attemptAnswers(): HasMany
    {
        return $this->hasMany(AttemptAnswer::class);
    }

    public function examQuestionSnapshots(): HasMany
    {
        return $this->hasMany(ExamQuestionSnapshot::class);
    }
}
