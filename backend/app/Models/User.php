<?php

namespace App\Models;

use App\Enums\Role;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'full_name',
        'email',
        'password',
        'role',
        'student_code',
        'avatar_url',
        'status',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'role' => Role::class,
            'password' => 'hashed',
            'email_verified_at' => 'datetime',
            'email_verification_required' => 'boolean',
            'teacher_approval_pending' => 'boolean',
            'student_code_verified' => 'boolean',
            'pending_registration_expires_at' => 'datetime',
        ];
    }

    public function isPendingRegistration(): bool
    {
        return $this->email_verification_required
            && $this->email_verified_at === null
            && $this->pending_registration_expires_at !== null;
    }

    public function isPendingRegistrationExpired(): bool
    {
        return $this->isPendingRegistration() && $this->pending_registration_expires_at->lte(now());
    }

    public function isEmailVerifiedOrNotRequired(): bool
    {
        return ! $this->email_verification_required || $this->email_verified_at !== null;
    }

    public function isAdmin(): bool
    {
        return $this->role === Role::Admin;
    }

    public function isTeacher(): bool
    {
        return $this->role === Role::Teacher;
    }

    public function isStudent(): bool
    {
        return $this->role === Role::Student;
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }

    public function taughtClassrooms(): HasMany
    {
        return $this->hasMany(Classroom::class, 'teacher_id');
    }

    public function classroomMemberships(): HasMany
    {
        return $this->hasMany(ClassroomMember::class, 'student_id');
    }

    public function enrolledClassrooms(): BelongsToMany
    {
        return $this->belongsToMany(Classroom::class, 'classroom_members', 'student_id', 'classroom_id')
            ->withPivot(['id', 'status', 'joined_at'])
            ->withTimestamps();
    }

    public function createdExams(): HasMany
    {
        return $this->hasMany(Exam::class, 'teacher_id');
    }

    public function examAttempts(): HasMany
    {
        return $this->hasMany(ExamAttempt::class, 'student_id');
    }
}
