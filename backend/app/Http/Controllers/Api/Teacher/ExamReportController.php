<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Exports\ExamScoresExport;
use App\Http\Controllers\Controller;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Services\GradingService;
use App\Services\StatisticsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ExamReportController extends Controller
{
    public function __construct(
        protected StatisticsService $statsService,
        protected GradingService $gradingService
    ) {}

    public function overview(int $id): JsonResponse
    {
        $exam = Exam::with(['subject:id,code,name', 'classrooms:id,name'])->findOrFail($id);
        $overview = $this->statsService->getOverview($exam);

        return response()->json([
            'exam' => $exam,
            'overview' => $overview,
        ]);
    }

    public function distribution(int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $distribution = $this->statsService->getScoreDistribution($exam);

        return response()->json($distribution);
    }

    public function itemAnalysis(int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $items = $this->statsService->getItemAnalysis($exam);

        return response()->json($items);
    }

    public function attempts(Request $request, int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);

        $query = ExamAttempt::with(['student:id,full_name,student_code,email'])
            ->where('exam_id', $exam->id);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = $request->input('search')) {
            $query->whereHas('student', function ($q) use ($search) {
                $q->where('full_name', 'like', "%{$search}%")
                    ->orWhere('student_code', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $attempts = $query->orderBy('total_score', 'desc')
            ->orderBy('submitted_at')
            ->paginate($request->input('per_page', 20));

        return response()->json($attempts);
    }

    public function attemptDetail(int $examId, int $attemptId): JsonResponse
    {
        $attempt = ExamAttempt::with(['student:id,full_name,student_code,email', 'cheatLogs', 'answers.question.options', 'exam'])
            ->where('exam_id', $examId)
            ->findOrFail($attemptId);

        $result = $this->gradingService->formatReviewResult($attempt);
        $result['student'] = $attempt->student;
        $result['cheat_logs'] = $attempt->cheatLogs;

        return response()->json($result);
    }

    public function monitor(int $id): JsonResponse
    {
        $exam = Exam::findOrFail($id);
        $live = $this->statsService->getMonitorData($exam);

        return response()->json($live);
    }

    public function export(int $id): BinaryFileResponse
    {
        $exam = Exam::findOrFail($id);
        $fileName = 'Bang_Diem_' . str_replace(' ', '_', $exam->exam_code) . '_' . date('Ymd_His') . '.xlsx';

        return Excel::download(new ExamScoresExport($exam), $fileName);
    }
}

