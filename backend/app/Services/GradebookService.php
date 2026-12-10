<?php

namespace App\Services;

use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\ExamAttempt;

class GradebookService
{
    /**
     * Build the gradebook matrix of a classroom: rows = approved students, columns = exams assigned to the class.
     * Each cell holds the final score resolved by the exam's grading_method, normalised to a 10-point scale for the average.
     */
    public function build(Classroom $classroom): array
    {
        $exams = $classroom->exams()
            ->whereIn('status', ['published', 'closed'])
            ->orderBy('start_time')
            ->get(['exams.id', 'exams.title', 'exams.exam_code', 'exams.total_score_scale', 'exams.grading_method', 'exams.start_time', 'exams.end_time', 'exams.status', 'exams.max_attempts']);

        $members = ClassroomMember::with('student:id,full_name,email,student_code')
            ->where('classroom_id', $classroom->id)
            ->where('status', 'approved')
            ->get()
            ->filter(fn ($m) => $m->student !== null)
            ->sortBy(fn ($m) => mb_strtolower($m->student->full_name))
            ->values();

        $studentIds = $members->pluck('student_id')->all();
        $examIds = $exams->pluck('id')->all();

        $attempts = (! empty($studentIds) && ! empty($examIds))
            ? ExamAttempt::whereIn('exam_id', $examIds)
                ->notCancelled()
                ->whereIn('student_id', $studentIds)
                ->get(['id', 'exam_id', 'student_id', 'attempt_number', 'total_score', 'status'])
                ->groupBy(fn ($a) => $a->student_id.'-'.$a->exam_id)
            : collect();

        $columnTotals = array_fill_keys($examIds, ['sum' => 0.0, 'count' => 0]);
        $rows = [];

        foreach ($members as $member) {
            $scores = [];
            $normalisedSum = 0.0;
            $normalisedCount = 0;

            foreach ($exams as $exam) {
                $studentAttempts = $attempts->get($member->student_id.'-'.$exam->id, collect());
                $final = $exam->resolveFinalScore($studentAttempts);

                $scores[$exam->id] = [
                    'score' => $final,
                    'attempts' => $studentAttempts->count(),
                    'in_progress' => $studentAttempts->contains(fn ($a) => $a->isInProgress()),
                ];

                if ($final !== null) {
                    $scale = $exam->total_score_scale > 0 ? $exam->total_score_scale : 10;
                    $normalisedSum += ($final / $scale) * 10;
                    $normalisedCount++;
                    $columnTotals[$exam->id]['sum'] += $final;
                    $columnTotals[$exam->id]['count']++;
                }
            }

            $rows[] = [
                'student_id' => $member->student_id,
                'student_code' => $member->student->student_code,
                'full_name' => $member->student->full_name,
                'email' => $member->student->email,
                'scores' => $scores,
                'completed_count' => $normalisedCount,
                'average' => $normalisedCount > 0 ? round($normalisedSum / $normalisedCount, 2) : null,
                // Missing exams count as 0 for the cumulative average when the exam is already closed
                'cumulative_average' => $this->cumulativeAverage($exams, $scores),
            ];
        }

        $columns = $exams->map(fn ($e) => [
            'id' => $e->id,
            'title' => $e->title,
            'exam_code' => $e->exam_code,
            'total_score_scale' => $e->total_score_scale,
            'grading_method' => $e->grading_method ?? 'highest',
            'status' => $e->status,
            'is_closed' => $e->isClosed(),
            'start_time' => $e->start_time?->toISOString(),
            'class_average' => $columnTotals[$e->id]['count'] > 0
                ? round($columnTotals[$e->id]['sum'] / $columnTotals[$e->id]['count'], 2)
                : null,
            'submitted_count' => $columnTotals[$e->id]['count'],
        ])->values()->all();

        $averages = array_filter(array_column($rows, 'average'), fn ($v) => $v !== null);

        return [
            'classroom' => [
                'id' => $classroom->id,
                'name' => $classroom->name,
                'class_code' => $classroom->class_code,
                'academic_year' => $classroom->academic_year,
            ],
            'exams' => $columns,
            'rows' => $rows,
            'summary' => [
                'student_count' => count($rows),
                'exam_count' => count($columns),
                'class_average' => count($averages) > 0 ? round(array_sum($averages) / count($averages), 2) : null,
            ],
        ];
    }

    private function cumulativeAverage($exams, array $scores): ?float
    {
        $sum = 0.0;
        $count = 0;
        foreach ($exams as $exam) {
            $score = $scores[$exam->id]['score'] ?? null;
            $scale = $exam->total_score_scale > 0 ? $exam->total_score_scale : 10;
            if ($score !== null) {
                $sum += ($score / $scale) * 10;
                $count++;
            } elseif ($exam->isClosed()) {
                $count++;
            }
        }

        return $count > 0 ? round($sum / $count, 2) : null;
    }
}
