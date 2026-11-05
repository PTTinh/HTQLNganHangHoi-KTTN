<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function stats(): JsonResponse
    {
        $userCounts = [
            'total' => User::count(),
            'admin' => User::where('role', Role::Admin)->count(),
            'teacher' => User::where('role', Role::Teacher)->count(),
            'student' => User::where('role', Role::Student)->count(),
            'locked' => User::where('status', 'locked')->count(),
        ];

        $systemStats = [
            'subjects' => Subject::count(),
            'classrooms' => Classroom::count(),
            'questions' => Question::count(),
            'exams' => Exam::count(),
            'active_exams' => Exam::where('status', 'published')->count(),
            'in_progress_attempts' => ExamAttempt::where('status', 'in_progress')->count(),
            'completed_attempts' => ExamAttempt::whereIn('status', ['submitted', 'auto_submitted', 'violated'])->count(),
        ];

        $recentAttempts = ExamAttempt::with(['student:id,full_name,student_code', 'exam:id,title,exam_type'])
            ->orderBy('id', 'desc')
            ->limit(10)
            ->get();

        return response()->json([
            'users' => $userCounts,
            'stats' => $systemStats,
            'recent_attempts' => $recentAttempts,
        ]);
    }
}

