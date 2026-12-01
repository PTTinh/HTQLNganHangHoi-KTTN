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
        'question_snapshot',
        'selected_option_id',
        'is_flagged',
        'max_score',
        'is_correct',
        'score_earned',
        'sync_version',
        'updated_at',
    ];

    protected function casts(): array
    {
        return [
            'options_order' => 'array',
            'question_snapshot' => 'array',
            'selected_option_id' => 'integer',
            'is_flagged' => 'boolean',
            'is_correct' => 'boolean',
            'max_score' => 'float',
            'score_earned' => 'float',
            'question_order' => 'integer',
            'sync_version' => 'integer',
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

    public function acceptsOption(?int $optionId): bool
    {
        return $optionId === null || in_array($optionId, $this->options_order ?? [], true);
    }

    public function conflictsWith(array $input): bool
    {
        if (! isset($input['base_version'])) {
            return false;
        }

        $version = (int) $input['base_version'];
        $selectedOption = isset($input['selected_option_id']) ? (int) $input['selected_option_id'] : null;
        $flagged = (bool) ($input['is_flagged'] ?? $this->is_flagged);

        return $version > $this->sync_version || ($version < $this->sync_version
            && ($selectedOption !== $this->selected_option_id || $flagged !== $this->is_flagged));
    }

    public function syncState(): array
    {
        return $this->only(['question_id', 'selected_option_id', 'is_flagged', 'sync_version']);
    }
}
