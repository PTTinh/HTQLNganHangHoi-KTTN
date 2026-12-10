<?php

namespace App\Models;

use App\Enums\ViolationType;
use App\Models\Concerns\NormalizesAppTimezone;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CheatLog extends Model
{
    use HasFactory, NormalizesAppTimezone;

    protected $fillable = [
        'attempt_id',
        'violation_type',
        'details',
        'detected_at',
        'event_id',
        'client_detected_at',
        'counted',
    ];

    protected function casts(): array
    {
        return [
            'violation_type' => ViolationType::class,
            'detected_at' => 'datetime',
            'client_detected_at' => 'datetime',
            'counted' => 'boolean',
        ];
    }

    public function attempt(): BelongsTo
    {
        return $this->belongsTo(ExamAttempt::class, 'attempt_id');
    }
}
