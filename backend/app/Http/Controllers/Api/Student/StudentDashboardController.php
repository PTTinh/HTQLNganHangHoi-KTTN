<?php

namespace App\Http\Controllers\Api\Student;

use App\Enums\AttemptStatus;
use App\Enums\ReviewMode;
use App\Http\Controllers\Controller;
use App\Models\ClassroomMember;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\QuestionFeedback;
use App\Models\StudentPracticeDeck;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StudentDashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $studentId = $request->user()->id;

        $classroomIds = ClassroomMember::where('student_id', $studentId)
            ->where('status', 'approved')
            ->pluck('classroom_id')
            ->all();

        // Completed attempts
        $completedAttempts = ExamAttempt::with('exam:id,title,exam_code,total_score_scale,review_mode')
            ->notCancelled()
            ->where('student_id', $studentId)
            ->whereIn('status', [AttemptStatus::Submitted, AttemptStatus::AutoSubmitted, AttemptStatus::Violated])
            ->whereNotNull('total_score')
            ->orderBy('submitted_at')
            ->get();

        $scoredAttempts = $completedAttempts->filter(fn ($a) => $a->exam && $a->exam->review_mode !== ReviewMode::NoReview)->values();

        $normalisedScores = $scoredAttempts->map(function ($a) {
            $scale = $a->exam?->total_score_scale > 0 ? $a->exam->total_score_scale : 10;

            return ($a->total_score / $scale) * 10;
        });

        $avgScore = $normalisedScores->isNotEmpty() ? round($normalisedScores->avg(), 2) : null;

        // Score progression chart data (over time)
        $scoreProgression = $scoredAttempts->map(function ($a) {
            $scale = $a->exam?->total_score_scale > 0 ? $a->exam->total_score_scale : 10;
            $scaledScore = round(($a->total_score / $scale) * 10, 2);

            return [
                'attempt_id' => $a->id,
                'exam_title' => $a->exam?->title ?? 'Bài thi',
                'exam_code' => $a->exam?->exam_code ?? '',
                'score' => $scaledScore,
                'raw_score' => $a->total_score,
                'scale' => $scale,
                'date' => $a->submitted_at ? $a->submitted_at->format('d/m') : '',
            ];
        });

        // Upcoming and currently open exams
        $now = now();
        $openExams = collect();
        if (! empty($classroomIds)) {
            $openExams = Exam::with(['subject:id,code,name', 'classrooms:id,name'])
                ->where('status', 'published')
                ->whereHas('classrooms', fn ($q) => $q->whereIn('classrooms.id', $classroomIds))
                ->where('end_time', '>=', $now)
                ->orderBy('start_time')
                ->limit(6)
                ->get();

            // Attach user attempt count
            $attemptsMap = ExamAttempt::whereIn('exam_id', $openExams->pluck('id'))
                ->notCancelled()
                ->where('student_id', $studentId)
                ->get()
                ->groupBy('exam_id');

            $openExams->transform(function ($e) use ($attemptsMap) {
                $userAttempts = $attemptsMap->get($e->id, collect());
                $e->my_attempts_count = $userAttempts->count();
                $e->can_take = $e->hasRemainingAttempts($userAttempts->count()) && $e->isOpen();

                return $e;
            });
        }

        // Practice decks count
        $practiceCount = StudentPracticeDeck::where('student_id', $studentId)->count();

        // Feedbacks submitted
        $feedbacks = QuestionFeedback::with(['exam:id,title,exam_code', 'question:id,content'])
            ->where('student_id', $studentId)
            ->orderBy('id', 'desc')
            ->limit(5)
            ->get();

        return response()->json([
            'stats' => [
                'enrolled_classrooms' => count($classroomIds),
                'completed_exams' => $completedAttempts->count(),
                'average_score' => $avgScore,
                'practice_decks' => $practiceCount,
                'pending_feedbacks' => QuestionFeedback::where('student_id', $studentId)->where('status', 'pending')->count(),
            ],
            'score_progression' => $scoreProgression,
            'open_exams' => $openExams,
            'recent_feedbacks' => $feedbacks,
        ]);
    }
}
