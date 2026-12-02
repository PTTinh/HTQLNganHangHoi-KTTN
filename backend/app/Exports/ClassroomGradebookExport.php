<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithTitle;

class ClassroomGradebookExport extends SafeExcelValueBinder implements FromArray, ShouldAutoSize, WithCustomValueBinder, WithHeadings, WithTitle
{
    /**
     * @param  array  $gradebook  Output of GradebookService::build()
     */
    public function __construct(
        protected array $gradebook
    ) {}

    public function title(): string
    {
        return 'So diem';
    }

    public function headings(): array
    {
        $headings = ['STT', 'Mã sinh viên', 'Họ và tên', 'Email'];
        foreach ($this->gradebook['exams'] as $exam) {
            $headings[] = $exam['title'].' ('.$exam['exam_code'].' / '.$exam['total_score_scale'].')';
        }
        $headings[] = 'Số bài đã làm';
        $headings[] = 'Điểm TB (thang 10)';
        $headings[] = 'Điểm TB tích lũy (thang 10)';

        return $headings;
    }

    public function array(): array
    {
        $data = [];
        foreach ($this->gradebook['rows'] as $idx => $row) {
            $line = [
                $idx + 1,
                $row['student_code'] ?? '---',
                $row['full_name'],
                $row['email'],
            ];
            foreach ($this->gradebook['exams'] as $exam) {
                $cell = $row['scores'][$exam['id']] ?? null;
                $line[] = ($cell && $cell['score'] !== null) ? number_format($cell['score'], 2) : '---';
            }
            $line[] = $row['completed_count'].'/'.count($this->gradebook['exams']);
            $line[] = $row['average'] !== null ? number_format($row['average'], 2) : '---';
            $line[] = $row['cumulative_average'] !== null ? number_format($row['cumulative_average'], 2) : '---';
            $data[] = $line;
        }

        $footer = ['', '', 'Điểm trung bình lớp', ''];
        foreach ($this->gradebook['exams'] as $exam) {
            $footer[] = $exam['class_average'] !== null ? number_format($exam['class_average'], 2) : '---';
        }
        $footer[] = '';
        $footer[] = $this->gradebook['summary']['class_average'] !== null
            ? number_format($this->gradebook['summary']['class_average'], 2)
            : '---';
        $footer[] = '';
        $data[] = $footer;

        return $data;
    }
}
