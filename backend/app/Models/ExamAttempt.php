<?php

namespace App\Models;

use App\Enums\AttemptStatus;
use App\Models\Concerns\NormalizesAppTimezone;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ExamAttempt extends Model
{
    use HasFactory, NormalizesAppTimezone;

    protected $fillable = [
        'exam_id',
        'student_id',
        'attempt_number',
        'started_at',
        'expires_at',
        'is_time_extended',
        'submitted_at',
        'cancelled_at',
        'total_questions',
        'correct_count',
        'total_score',
        'violation_count',
        'ip_address',
        'status',
        'answers_revision',
        'last_seen_at',
        'needs_review_at',
        'write_session_hash',
        'pending_session_hash',
    ];

    protected $hidden = ['write_session_hash', 'pending_session_hash'];

    public function proctorEvents(): HasMany
    {
        return $this->hasMany(ProctorEvent::class, 'attempt_id');
    }

    public function terminalDecision(): HasOne
    {
        return $this->hasOne(ProctorEvent::class, 'attempt_id')
            ->ofMany(['id' => 'max'], fn ($query) => $query->whereIn('type', ProctorEvent::TERMINAL_DECISIONS));
    }

    public function interventionReceipt(): ?array
    {
        $event = $this->terminalDecision;
        if (! $event) {
            return null;
        }
        $suspended = in_array($event->type, ['suspended', 'collect'], true)
            || ($event->type === 'force_submit' && $this->status === AttemptStatus::Violated);

        return [
            'action' => $suspended ? 'suspended' : 'collected',
            'reason' => $event->public_message,
            'handled_at' => $event->created_at->toISOString(),
        ];
    }

    protected function casts(): array
    {
        return [
            'answers_revision' => 'integer',
            'last_seen_at' => 'datetime',
            'needs_review_at' => 'datetime',
            'status' => AttemptStatus::class,
            'started_at' => 'datetime',
            'expires_at' => 'datetime',
            'is_time_extended' => 'boolean',
            'submitted_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'total_score' => 'float',
            'correct_count' => 'integer',
            'total_questions' => 'integer',
            'violation_count' => 'integer',
            'attempt_number' => 'integer',
        ];
    }

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function answers(): HasMany
    {
        return $this->hasMany(AttemptAnswer::class, 'attempt_id')->orderBy('question_order');
    }

    public function cheatLogs(): HasMany
    {
        return $this->hasMany(CheatLog::class, 'attempt_id');
    }

    public function scopeNotCancelled(Builder $query): Builder
    {
        return $query->whereNull('exam_attempts.cancelled_at');
    }

    public function isCancelled(): bool
    {
        return $this->cancelled_at !== null;
    }

    public function isInProgress(): bool
    {
        return ! $this->isCancelled() && $this->status === AttemptStatus::InProgress;
    }

    public function isExamClosedForAttempt(): bool
    {
        if (! $this->exam) {
            return false;
        }
        if ($this->exam->status === 'closed') {
            return true;
        }
        if ($this->is_time_extended) {
            return false;
        }

        return $this->exam->isClosed();
    }

    public function graceSeconds(): int
    {
        return (int) SystemSetting::getValue(
            'grace_period_seconds',
            config('exam.default_grace_period_seconds', 10)
        );
    }

    public function isPastGracePeriod(): bool
    {
        return now()->gt($this->expires_at->copy()->addSeconds($this->graceSeconds()));
    }

    public function shouldAutoSubmitNow(): bool
    {
        return $this->isExamClosedForAttempt() || $this->isPastGracePeriod();
    }

    public function isExpired(): bool
    {
        return now()->isAfter($this->expires_at);
    }

    public function remainingSeconds(): int
    {
        if (! $this->isInProgress()) {
            return 0;
        }
        $diff = now()->diffInSeconds($this->expires_at, false);

        return max(0, (int) $diff);
    }
}
