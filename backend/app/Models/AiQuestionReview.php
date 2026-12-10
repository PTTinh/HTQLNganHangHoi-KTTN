<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiQuestionReview extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['question' => 'array', 'result' => 'array', 'accepted_fields' => 'array', 'completed_at' => 'datetime'];
    }
}
