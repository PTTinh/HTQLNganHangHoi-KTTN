<?php

namespace App\Exports;

use App\Models\Exam;
use App\Models\ExamAttempt;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;

class ExamScoresExport extends SafeExcelValueBinder implements FromCollection, ShouldAutoSize, WithCustomValueBinder, WithHeadings, WithMapping
{
    private int $stt = 0;

    public function __construct(
        protected Exam $exam
    ) {}

    public function collection()
    {
        return ExamAttempt::with(['student', 'exam', 'terminalDecision'])
            ->notCancelled()
            ->where('exam_id', $this->exam->id)
            ->orderBy('total_score', 'desc')
            ->orderBy('submitted_at')
            ->get();
    }

    public function headings(): array
    {
        return [
            'STT',
            'Mã sinh viên',
            'Họ và tên',
            'Email',
            'Điểm số',
            'Thang điểm',
            'Số câu đúng',
            'Tổng số câu',
            'Số lần vi phạm',
            'Trạng thái',
            'Thời gian bắt đầu',
            'Thời gian nộp bài',
        ];
    }

    public function map($attempt): array
    {
        $this->stt++;

        $statusStr = match ($attempt->status->value) {
            'submitted' => $attempt->interventionReceipt() ? 'Giáo viên thu bài' : 'Đã nộp bài',
            'auto_submitted' => 'Hết giờ tự nộp',
            'violated' => 'Đình chỉ vi phạm',
            default => 'Đang làm bài',
        };

        return [
            $this->stt,
            $attempt->student->student_code ?? '---',
            $attempt->student->full_name,
            $attempt->student->email,
            $attempt->total_score !== null ? number_format($attempt->total_score, 2) : '---',
            $attempt->exam->total_score_scale,
            $attempt->correct_count,
            $attempt->total_questions,
            $attempt->violation_count,
            $statusStr,
            $attempt->started_at?->format('H:i:s d/m/Y') ?? '',
            $attempt->submitted_at?->format('H:i:s d/m/Y') ?? '',
        ];
    }
}
