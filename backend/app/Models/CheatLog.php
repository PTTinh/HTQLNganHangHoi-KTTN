<?php

namespace App\Models;

use App\Enums\ViolationType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CheatLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'attempt_id',
        'violation_type',
        'details',
        'detected_at',
    ];

    protected function casts(): array
    {
        return [
            'violation_type' => ViolationType::class,
            'detected_at' => 'datetime',
        ];
    }

    public function attempt(): BelongsTo
    {
        return $this->belongsTo(ExamAttempt::class, 'attempt_id');
    }
}

