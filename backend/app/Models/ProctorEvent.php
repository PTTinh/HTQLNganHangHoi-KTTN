<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProctorEvent extends Model
{
    public $timestamps = false;

    public const TERMINAL_DECISIONS = ['collected', 'suspended', 'collect', 'force_submit'];

    protected $fillable = ['attempt_id', 'actor_id', 'type', 'details', 'created_at', 'public_message', 'request_id', 'read_at'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime', 'read_at' => 'datetime'];
    }
}
