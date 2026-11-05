<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DocumentImport extends Model
{
    use HasFactory;

    protected $fillable = [
        'uploaded_by',
        'original_filename',
        'file_path',
        'file_type',
        'parsed_count',
        'status',
        'draft_data',
    ];

    protected $hidden = [
        'draft_data',
    ];

    protected function casts(): array
    {
        return [
            'draft_data' => 'array',
        ];
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class, 'import_id');
    }

    public function exams(): HasMany
    {
        return $this->hasMany(Exam::class, 'import_id');
    }
}

