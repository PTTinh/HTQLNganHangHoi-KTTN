<?php

namespace App\Imports;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class UsersImport implements ToCollection, WithHeadingRow
{
    public int $successCount = 0;
    public array $errors = [];

    public function collection(Collection $rows)
    {
        $defaultPassword = Hash::make('123456');

        foreach ($rows as $index => $row) {
            $rowNum = $index + 2; // +1 for 0-index, +1 for header
            $email = trim($row['email'] ?? '');
            $fullName = trim($row['full_name'] ?? $row['ho_va_ten'] ?? '');
            $roleStr = strtolower(trim($row['role'] ?? 'student'));
            $studentCode = trim($row['student_code'] ?? $row['mssv'] ?? '') ?: null;
            $rawPass = trim($row['password'] ?? '');

            if (empty($email) || empty($fullName)) {
                $this->errors[] = "Dòng {$rowNum}: Thiếu email hoặc họ tên.";
                continue;
            }

            if (User::where('email', $email)->exists()) {
                $this->errors[] = "Dòng {$rowNum}: Email {$email} đã tồn tại trong hệ thống.";
                continue;
            }

            if ($studentCode && User::where('student_code', $studentCode)->exists()) {
                $this->errors[] = "Dòng {$rowNum}: MSSV {$studentCode} đã tồn tại trong hệ thống.";
                continue;
            }

            $role = match ($roleStr) {
                'admin' => Role::Admin,
                'teacher', 'giao_vien' => Role::Teacher,
                default => Role::Student,
            };

            User::create([
                'full_name' => $fullName,
                'email' => $email,
                'role' => $role,
                'student_code' => $studentCode,
                'password' => $rawPass ? Hash::make($rawPass) : $defaultPassword,
                'status' => 'active',
            ]);

            $this->successCount++;
        }
    }
}

