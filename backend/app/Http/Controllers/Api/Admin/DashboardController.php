<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\AttemptStatus;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\CheatLog;
use App\Models\Classroom;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\QuestionFeedback;
use App\Models\Subject;
use App\Models\User;
use Carbon\Carbon;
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
            'public_questions' => Question::where('visibility', Question::VISIBILITY_PUBLIC)->count(),
            'pending_public_questions' => Question::where('visibility', Question::VISIBILITY_PENDING)->count(),
            'exams' => Exam::count(),
            'active_exams' => Exam::where('status', 'published')->count(),
            'in_progress_attempts' => ExamAttempt::notCancelled()->where('status', AttemptStatus::InProgress)->count(),
            'completed_attempts' => ExamAttempt::notCancelled()->whereIn('status', [
                AttemptStatus::Submitted,
                AttemptStatus::AutoSubmitted,
                AttemptStatus::Violated,
            ])->count(),
            'cheat_logs_count' => CheatLog::count(),
            'pending_feedbacks' => QuestionFeedback::where('status', 'pending')->count(),
        ];

        // Status distribution
        $statusDistribution = [
            'submitted' => ExamAttempt::notCancelled()->where('status', AttemptStatus::Submitted)->count(),
            'auto_submitted' => ExamAttempt::notCancelled()->where('status', AttemptStatus::AutoSubmitted)->count(),
            'violated' => ExamAttempt::notCancelled()->where('status', AttemptStatus::Violated)->count(),
            'in_progress' => ExamAttempt::notCancelled()->where('status', AttemptStatus::InProgress)->count(),
        ];

        // 7-day attempt trends
        $sevenDays = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = Carbon::today()->subDays($i);
            $dateStr = $date->format('Y-m-d');
            $displayDate = $date->format('d/m');

            $attempts = ExamAttempt::notCancelled()->whereDate('created_at', $dateStr)->get();
            $sevenDays[] = [
                'date' => $displayDate,
                'total' => $attempts->count(),
                'submitted' => $attempts->where('status', AttemptStatus::Submitted)->count(),
                'auto_submitted' => $attempts->where('status', AttemptStatus::AutoSubmitted)->count(),
                'violated' => $attempts->where('status', AttemptStatus::Violated)->count(),
            ];
        }

        // Real-time active exams
        $now = now();
        $liveExams = Exam::with(['subject:id,code,name', 'teacher:id,full_name'])
            ->where('status', 'published')
            ->where('start_time', '<=', $now)
            ->where('end_time', '>=', $now)
            ->withCount([
                'attempts as in_progress_count' => fn ($q) => $q->notCancelled()->where('status', AttemptStatus::InProgress),
                'attempts as finished_count' => fn ($q) => $q->notCancelled()->where('status', '!=', AttemptStatus::InProgress),
            ])
            ->orderBy('end_time')
            ->limit(8)
            ->get();

        $recentAttempts = ExamAttempt::with(['student:id,full_name,student_code', 'exam:id,title,exam_type'])
            ->notCancelled()
            ->orderBy('id', 'desc')
            ->limit(10)
            ->get();

        return response()->json([
            'users' => $userCounts,
            'stats' => $systemStats,
            'status_distribution' => $statusDistribution,
            'attempt_trends' => $sevenDays,
            'live_exams' => $liveExams,
            'recent_attempts' => $recentAttempts,
        ]);
    }
}
