<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subject extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'description',
    ];

    public function classrooms(): HasMany
    {
        return $this->hasMany(Classroom::class);
    }

    public function questionCategories(): HasMany
    {
        return $this->hasMany(QuestionCategory::class);
    }

    public function exams(): HasMany
    {
        return $this->hasMany(Exam::class);
    }
}

