<?php

namespace App\Imports;

use App\Enums\Role;
use App\Jobs\SendAccountMail;
use App\Models\User;
use App\Services\AccountEmailService;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class UsersImport implements ToCollection, WithHeadingRow
{
    public int $successCount = 0;

    public int $activationLinksSent = 0;

    public array $errors = [];

    public function collection(Collection $rows)
    {
        $emails = app(AccountEmailService::class);
        $placeholderHash = null;

        foreach ($rows as $index => $row) {
            $rowNum = $index + 2; // +1 for 0-index, +1 for header
            $email = AccountEmailService::normalize((string) ($row['email'] ?? ''));
            $fullName = trim((string) ($row['full_name'] ?? $row['ho_va_ten'] ?? ''));
            $roleStr = strtolower(trim((string) ($row['role'] ?? 'student')));
            $studentCode = trim((string) ($row['student_code'] ?? $row['mssv'] ?? '')) ?: null;
            $rawPass = trim((string) ($row['password'] ?? ''));

            if ($email === '' || $fullName === '') {
                $this->errors[] = "Dòng {$rowNum}: Thiếu email hoặc họ tên.";

                continue;
            }

            if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $this->errors[] = "Dòng {$rowNum}: Email {$email} không đúng định dạng.";

                continue;
            }

            if ($rawPass !== '' && mb_strlen($rawPass) < 6) {
                $this->errors[] = "Dòng {$rowNum}: Mật khẩu phải có ít nhất 6 ký tự (hoặc để trống để gửi liên kết kích hoạt).";

                continue;
            }

            $emails->pruneExpiredPendingRegistrations($email, $studentCode);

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

            $needsActivationLink = ($rawPass === '');
            $passwordHash = $needsActivationLink
                ? ($placeholderHash ??= Hash::make(Str::random(48)))
                : Hash::make($rawPass);

            DB::transaction(function () use ($fullName, $email, $role, $studentCode, $passwordHash, $needsActivationLink) {
                $user = new User([
                    'full_name' => $fullName,
                    'email' => $email,
                    'role' => $role,
                    'student_code' => $studentCode,
                    'password' => $passwordHash,
                    'status' => 'active',
                ]);
                $user->student_code_verified = ($studentCode !== null);
                $user->save();

                if ($needsActivationLink) {
                    $token = Password::createToken($user);
                    SendAccountMail::enqueue($user, $email, SendAccountMail::ACTIVATE, $token);
                }
            });

            if ($needsActivationLink) {
                $this->activationLinksSent++;
            }
            $this->successCount++;
        }
    }
}
