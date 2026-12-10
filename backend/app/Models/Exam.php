<?php

namespace App\Models;

use App\Enums\AttemptStatus;
use App\Enums\ExamType;
use App\Enums\ReviewMode;
use App\Models\Concerns\NormalizesAppTimezone;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Exam extends Model
{
    use HasFactory, NormalizesAppTimezone;

    protected $fillable = [
        'teacher_id',
        'subject_id',
        'import_id',
        'title',
        'description',
        'exam_code',
        'exam_type',
        'duration_minutes',
        'start_time',
        'end_time',
        'max_attempts',
        'grading_method',
        'total_score_scale',
        'shuffle_questions',
        'shuffle_options',
        'review_mode',
        'max_cheat_warnings',
        'access_password',
        'status',
        'violation_policy',
        'single_writer',
        'closed_at',
    ];

    protected $hidden = [
        'access_password',
    ];

    protected $appends = [
        'has_password',
    ];

    public function getHasPasswordAttribute(): bool
    {
        return ! empty($this->access_password);
    }

    protected function casts(): array
    {
        return [
            'single_writer' => 'boolean',
            'closed_at' => 'datetime',
            'exam_type' => ExamType::class,
            'review_mode' => ReviewMode::class,
            'start_time' => 'datetime',
            'end_time' => 'datetime',
            'shuffle_questions' => 'boolean',
            'shuffle_options' => 'boolean',
            'total_score_scale' => 'float',
            'max_attempts' => 'integer',
            'max_cheat_warnings' => 'integer',
            'duration_minutes' => 'integer',
        ];
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function import(): BelongsTo
    {
        return $this->belongsTo(DocumentImport::class, 'import_id');
    }

    public function classrooms(): BelongsToMany
    {
        return $this->belongsToMany(Classroom::class, 'exam_classrooms');
    }

    public function examQuestions(): HasMany
    {
        return $this->hasMany(ExamQuestion::class)->orderBy('order_index');
    }

    public function questions(): BelongsToMany
    {
        return $this->belongsToMany(Question::class, 'exam_questions')
            ->withPivot(['id', 'score', 'order_index'])
            ->withTimestamps()
            ->orderByPivot('order_index');
    }

    public function matrices(): HasMany
    {
        return $this->hasMany(ExamMatrix::class);
    }

    public function attempts(): HasMany
    {
        return $this->hasMany(ExamAttempt::class);
    }

    public function questionSnapshots(): HasMany
    {
        return $this->hasMany(ExamQuestionSnapshot::class);
    }

    public function isPublished(): bool
    {
        return $this->status === 'published';
    }

    public function isClosed(): bool
    {
        return $this->status === 'closed' || ($this->end_time && now()->isAfter($this->end_time));
    }

    public function hasAttemptsEligibleForMoreTime(): bool
    {
        if ($this->status === 'closed') {
            return false;
        }

        $graceSeconds = (int) SystemSetting::getValue(
            'grace_period_seconds',
            config('exam.default_grace_period_seconds', 10)
        );
        $now = now();
        $threshold = $now->copy()->subSeconds($graceSeconds);

        return $this->attempts()
            ->notCancelled()
            ->where('status', AttemptStatus::InProgress)
            ->where(function ($query) use ($now, $threshold) {
                $query->where('expires_at', '>', $now)
                    ->orWhere(function ($query) use ($threshold) {
                        $query->where('is_time_extended', true)->where('expires_at', '>=', $threshold);
                    });
            })
            ->exists();
    }

    public function canRevealAfterClosedReview(): bool
    {
        return $this->isClosed() && ! $this->hasAttemptsEligibleForMoreTime();
    }

    public function isOpen(): bool
    {
        if ($this->status !== 'published') {
            return false;
        }
        $now = now();

        return $now->gte($this->start_time) && $now->lte($this->end_time);
    }

    public function isAvailableToStudent(int $studentId): bool
    {
        return ! $this->classrooms()->exists() || ClassroomMember::whereIn('classroom_id', $this->classrooms()->select('classrooms.id'))
            ->where('student_id', $studentId)
            ->where('status', 'approved')
            ->exists();
    }

    public function hasRemainingAttempts(int $count): bool
    {
        return $this->max_attempts === 0 || $count < $this->max_attempts;
    }

    /**
     * Resolve the final score from a student's attempts according to grading_method
     * (highest | latest | average). In-progress attempts are ignored.
     */
    public function resolveFinalScore(iterable $attempts): ?float
    {
        $finished = collect($attempts)
            ->filter(fn ($a) => ! $a->isCancelled() && ! $a->isInProgress() && $a->total_score !== null)
            ->sortBy('attempt_number')
            ->values();

        if ($finished->isEmpty()) {
            return null;
        }

        $score = match ($this->grading_method ?? 'highest') {
            'latest' => (float) $finished->last()->total_score,
            'average' => (float) $finished->avg('total_score'),
            default => (float) $finished->max('total_score'),
        };

        return round($score, 2);
    }
}
