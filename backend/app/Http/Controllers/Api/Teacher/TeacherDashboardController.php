<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Enums\AttemptStatus;
use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\QuestionFeedback;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TeacherDashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->isAdmin();

        $classroomQuery = Classroom::with('subject:id,code,name')
            ->withCount([
                'members as total_students' => fn ($q) => $q->where('status', 'approved'),
                'members as pending_students' => fn ($q) => $q->where('status', 'pending'),
                'exams',
            ]);
        if (! $isAdmin) {
            $classroomQuery->where('teacher_id', $user->id);
        }
        $classrooms = $classroomQuery->orderBy('name')->get();
        $classroomIds = $classrooms->pluck('id')->all();

        $examQuery = Exam::query();
        if (! $isAdmin) {
            $examQuery->where('teacher_id', $user->id);
        }
        $examIds = (clone $examQuery)->pluck('id')->all();

        $now = now();
        $activeExams = (clone $examQuery)
            ->with(['subject:id,code,name', 'classrooms:id,name'])
            ->where('status', 'published')
            ->where('start_time', '<=', $now->copy()->endOfDay())
            ->where('end_time', '>=', $now)
            ->withCount([
                'attempts as in_progress_count' => fn ($q) => $q->notCancelled()->where('status', AttemptStatus::InProgress),
                'attempts as submitted_count' => fn ($q) => $q->notCancelled()->where('status', '!=', AttemptStatus::InProgress),
            ])
            ->orderBy('end_time')
            ->limit(10)
            ->get();

        $pendingMembers = ClassroomMember::with(['student:id,full_name,email,student_code', 'classroom:id,name,class_code'])
            ->whereIn('classroom_id', $classroomIds ?: [0])
            ->where('status', 'pending')
            ->orderBy('joined_at', 'desc')
            ->limit(20)
            ->get();

        // Average score per classroom (normalised to 10) over finished attempts of exams assigned to that classroom
        $classAverages = [];
        foreach ($classrooms as $classroom) {
            $classExamIds = $classroom->exams()->pluck('exams.id')->all();
            $studentIds = $classroom->members()->where('status', 'approved')->pluck('student_id')->all();

            $avg = null;
            $count = 0;
            if (! empty($classExamIds) && ! empty($studentIds)) {
                $rows = ExamAttempt::join('exams', 'exams.id', '=', 'exam_attempts.exam_id')
                    ->notCancelled()
                    ->whereIn('exam_attempts.exam_id', $classExamIds)
                    ->whereIn('exam_attempts.student_id', $studentIds)
                    ->where('exam_attempts.status', '!=', AttemptStatus::InProgress->value)
                    ->whereNotNull('exam_attempts.total_score')
                    ->get(['exam_attempts.total_score', 'exams.total_score_scale']);

                $count = $rows->count();
                if ($count > 0) {
                    $avg = round($rows->avg(fn ($r) => ($r->total_score / max(1, (float) $r->total_score_scale)) * 10), 2);
                }
            }

            $classAverages[] = [
                'classroom_id' => $classroom->id,
                'name' => $classroom->name,
                'class_code' => $classroom->class_code,
                'average' => $avg,
                'attempt_count' => $count,
            ];
        }

        // Score distribution across all finished attempts of the teacher's exams (10 buckets on a 10-point scale)
        $distribution = array_fill(0, 10, 0);
        if (! empty($examIds)) {
            ExamAttempt::join('exams', 'exams.id', '=', 'exam_attempts.exam_id')
                ->notCancelled()
                ->whereIn('exam_attempts.exam_id', $examIds)
                ->where('exam_attempts.status', '!=', AttemptStatus::InProgress->value)
                ->whereNotNull('exam_attempts.total_score')
                ->get(['exam_attempts.total_score', 'exams.total_score_scale'])
                ->each(function ($r) use (&$distribution) {
                    $normalised = ($r->total_score / max(1, (float) $r->total_score_scale)) * 10;
                    $bucket = min(9, max(0, (int) floor($normalised)));
                    $distribution[$bucket]++;
                });
        }

        $feedbackQuery = QuestionFeedback::with(['student:id,full_name,student_code', 'question:id,content', 'exam:id,title'])
            ->where('status', 'pending');
        if (! $isAdmin) {
            $feedbackQuery->where(function ($q) use ($user) {
                $q->whereHas('question', fn ($qq) => $qq->where('created_by', $user->id))
                    ->orWhereHas('exam', fn ($qq) => $qq->where('teacher_id', $user->id));
            });
        }
        $pendingFeedbackCount = (clone $feedbackQuery)->count();
        $recentFeedbacks = $feedbackQuery->orderBy('id', 'desc')->limit(8)->get();

        $questionQuery = Question::query();
        if (! $isAdmin) {
            $questionQuery->where('created_by', $user->id);
        }

        return response()->json([
            'stats' => [
                'classrooms' => $classrooms->count(),
                'students' => (int) $classrooms->sum('total_students'),
                'pending_students' => (int) $classrooms->sum('pending_students'),
                'exams' => count($examIds),
                'published_exams' => (clone $examQuery)->where('status', 'published')->count(),
                'active_exams' => $activeExams->count(),
                'in_progress_attempts' => (int) $activeExams->sum('in_progress_count'),
                'my_questions' => (clone $questionQuery)->count(),
                'pending_public_questions' => (clone $questionQuery)->where('visibility', Question::VISIBILITY_PENDING)->count(),
                'pending_feedbacks' => $pendingFeedbackCount,
            ],
            'active_exams' => $activeExams,
            'pending_members' => $pendingMembers,
            'class_averages' => $classAverages,
            'score_distribution' => collect($distribution)->map(fn ($c, $i) => [
                'range' => $i.'-'.($i + 1),
                'count' => $c,
            ])->values(),
            'recent_feedbacks' => $recentFeedbacks,
        ]);
    }
}
