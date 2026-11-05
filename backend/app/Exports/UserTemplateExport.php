<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;

class UserTemplateExport implements FromArray, ShouldAutoSize, WithHeadings
{
    public function headings(): array
    {
        return ['ho_va_ten', 'email', 'role', 'mssv', 'password'];
    }

    public function array(): array
    {
        return [
            [
                'Nguyễn Văn A',
                'nguyenvana@demo.vn',
                'student',
                'SV2026001',
                '123456',
            ],
            [
                'Trần Thị B',
                'tranthib@demo.vn',
                'teacher',
                '',
                '123456',
            ],
            [
                'Lê Văn C',
                'levanc@demo.vn',
                'student',
                'SV2026002',
                '123456',
            ],
        ];
    }
}
