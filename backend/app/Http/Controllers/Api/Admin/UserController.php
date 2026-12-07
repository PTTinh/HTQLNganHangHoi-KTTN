<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Role;
use App\Exports\UserTemplateExport;
use App\Http\Controllers\Controller;
use App\Imports\UsersImport;
use App\Jobs\SendAccountMail;
use App\Models\User;
use App\Services\AccountEmailService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\PersonalAccessToken;
use Maatwebsite\Excel\Facades\Excel;

class UserController extends Controller
{
    public function __construct(private AccountEmailService $emails) {}

    private function isLastActiveAdmin(User $user): bool
    {
        return $user->isAdmin()
            && $user->status === 'active'
            && User::where('role', Role::Admin)->where('status', 'active')->count() <= 1;
    }

    public function index(Request $request): JsonResponse
    {
        $query = User::query();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('full_name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('student_code', 'like', "%{$search}%");
            });
        }

        if ($role = $request->input('role')) {
            $query->where('role', $role);
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($request->has('teacher_approval_pending')) {
            $query->where('teacher_approval_pending', $request->boolean('teacher_approval_pending'));
        }

        $users = $query->orderBy('id', 'desc')->paginate($request->input('per_page', 15));

        return response()->json($users);
    }

    public function store(Request $request): JsonResponse
    {
        $email = AccountEmailService::normalize((string) $request->input('email', ''));
        $studentCode = trim((string) ($request->input('student_code') ?? '')) ?: null;
        $this->emails->pruneExpiredPendingRegistrations($email, $studentCode);

        $request->merge([
            'email' => $email,
            'student_code' => $studentCode,
        ]);

        $validated = $request->validate([
            'full_name' => 'required|string|max:100',
            'email' => 'required|email|max:150|unique:users,email',
            'password' => 'required|string|min:6',
            'role' => ['required', Rule::enum(Role::class)],
            'student_code' => 'nullable|string|max:50|unique:users,student_code',
            'student_code_verified' => 'nullable|boolean',
            'status' => 'nullable|in:active,locked',
        ]);

        $validated['password'] = Hash::make($validated['password']);
        $validated['status'] = $validated['status'] ?? 'active';
        $isCodeVerified = $studentCode !== null
            ? ($request->has('student_code_verified') ? $request->boolean('student_code_verified') : true)
            : false;

        unset($validated['student_code_verified']);
        $user = new User($validated);
        $user->student_code_verified = $isCodeVerified;
        $user->save();

        return response()->json([
            'message' => 'Tạo tài khoản thành công.',
            'user' => $user,
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $user = User::findOrFail($id);

        return response()->json($user);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);

        $email = AccountEmailService::normalize((string) $request->input('email', ''));
        $studentCode = trim((string) ($request->input('student_code') ?? '')) ?: null;
        $this->emails->pruneExpiredPendingRegistrations($email, $studentCode, $id);

        $request->merge([
            'email' => $email,
            'student_code' => $studentCode,
        ]);

        $validated = $request->validate([
            'full_name' => 'required|string|max:100',
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::enum(Role::class)],
            'student_code' => ['nullable', 'string', 'max:50', Rule::unique('users', 'student_code')->ignore($user->id)],
            'student_code_verified' => 'nullable|boolean',
            'status' => 'required|in:active,locked',
            'password' => 'nullable|string|min:6',
        ]);

        $newRole = $validated['role'] instanceof Role ? $validated['role'] : Role::from((string) $validated['role']);
        if ($this->isLastActiveAdmin($user) && ($newRole !== Role::Admin || $validated['status'] !== 'active')) {
            return response()->json([
                'message' => 'Không thể khóa hoặc hạ quyền tài khoản Admin hoạt động duy nhất.',
            ], 422);
        }

        if (! empty($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        } else {
            unset($validated['password']);
        }
        unset($validated['student_code_verified']);

        $user = DB::transaction(function () use ($id, $validated, $studentCode, $request) {
            $user = User::query()->lockForUpdate()->findOrFail($id);
            if ($user->teacher_approval_pending && $validated['role'] !== Role::Teacher->value) {
                abort(422, 'Vui lòng duyệt đăng ký trước khi thay đổi vai trò Giáo viên.');
            }

            $emailChanged = AccountEmailService::normalize($user->email) !== AccountEmailService::normalize($validated['email']);
            if ($emailChanged || isset($validated['password']) || $validated['status'] === 'locked') {
                $this->emails->invalidateCredentials($user);
            }
            if ($emailChanged) {
                $user->email_verified_at = null;
            }
            if (! $user->teacher_approval_pending) {
                $user->pending_registration_expires_at = null;
            }
            if ($studentCode === null) {
                $user->student_code_verified = false;
            } elseif ($request->has('student_code_verified')) {
                $user->student_code_verified = $request->boolean('student_code_verified');
            } elseif ($studentCode !== $user->student_code) {
                $user->student_code_verified = true;
            }
            $user->fill($validated)->save();

            return $user;
        });

        return response()->json([
            'message' => 'Cập nhật tài khoản thành công.',
            'user' => $user,
        ]);
    }

    public function approveTeacherRegistration(int $id): JsonResponse
    {
        $user = DB::transaction(function () use ($id) {
            $user = User::query()->lockForUpdate()->findOrFail($id);
            abort_unless($user->isTeacher(), 422, 'Chỉ có thể duyệt đăng ký tài khoản Giáo viên.');

            if ($user->teacher_approval_pending) {
                abort_unless($user->isActive() && $user->email_verified_at !== null, 422,
                    'Tài khoản cần đang hoạt động và đã xác minh email trước khi được duyệt.');
                $user->teacher_approval_pending = false;
                $user->save();
            }

            return $user;
        });

        return response()->json([
            'message' => 'Đã duyệt đăng ký Giáo viên.',
            'user' => $user,
        ]);
    }

    public function toggleStatus(int $id): JsonResponse
    {
        $user = User::findOrFail($id);

        if ($this->isLastActiveAdmin($user)) {
            return response()->json(['message' => 'Không thể khóa tài khoản Admin hoạt động duy nhất.'], 422);
        }

        $newStatus = ($user->status === 'active') ? 'locked' : 'active';
        $user->update(['status' => $newStatus]);

        if ($newStatus === 'locked') {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => $newStatus === 'active' ? 'Đã kích hoạt tài khoản.' : 'Đã khóa tài khoản.',
            'status' => $newStatus,
        ]);
    }

    public function downloadTemplate()
    {
        return Excel::download(new UserTemplateExport, 'Mau_Import_Nguoi_Dung.xlsx');
    }

    public function bulkStatus(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_ids' => 'required|array|min:1',
            'user_ids.*' => 'integer|exists:users,id',
            'status' => 'required|in:active,locked',
        ]);

        $currentUserId = $request->user()->id;
        $status = $validated['status'];

        // Protect current admin from locking themselves
        $userIds = array_values(array_filter($validated['user_ids'], fn ($id) => $id != $currentUserId));

        $count = User::whereIn('id', $userIds)
            ->where('status', '!=', $status)
            ->update(['status' => $status]);

        if ($status === 'locked' && ! empty($userIds)) {
            PersonalAccessToken::where('tokenable_type', User::class)
                ->whereIn('tokenable_id', $userIds)
                ->delete();
        }

        return response()->json([
            'message' => ($status === 'active' ? 'Đã mở khóa ' : 'Đã khóa ')."{$count} tài khoản thành công.",
            'updated_count' => $count,
        ]);
    }

    public function resetPassword(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);

        $validated = $request->validate([
            'password' => 'nullable|string|min:6|max:100',
        ]);

        $customPassword = isset($validated['password']) ? trim((string) $validated['password']) : '';

        if ($customPassword !== '') {
            DB::transaction(function () use ($user, $customPassword) {
                $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
                $lockedUser->password = Hash::make($customPassword);
                $lockedUser->save();
                $this->emails->invalidateCredentials($lockedUser);
            });

            return response()->json([
                'message' => "Đã đặt lại mật khẩu cho tài khoản {$user->email}.",
                'reset_link_sent' => false,
                'default_password' => null,
            ]);
        }

        if (! $user->isActive()) {
            return response()->json([
                'message' => 'Không thể gửi liên kết đặt lại mật khẩu cho tài khoản đang bị khóa.',
            ], 422);
        }

        DB::transaction(function () use ($user) {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            $lockedUser->password = Hash::make(Str::random(48));
            $lockedUser->save();
            $this->emails->invalidateCredentials($lockedUser);

            $token = Password::createToken($lockedUser);
            $purpose = $lockedUser->email_verified_at ? SendAccountMail::RESET : SendAccountMail::ACTIVATE;
            SendAccountMail::enqueue(
                $lockedUser,
                AccountEmailService::normalize($lockedUser->email),
                $purpose,
                $token
            );
        });

        return response()->json([
            'message' => "Đã vô hiệu hóa mật khẩu cũ và gửi liên kết đặt lại mật khẩu dùng một lần tới {$user->email}.",
            'reset_link_sent' => true,
            'default_password' => null,
        ]);
    }

    public function import(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|mimes:xlsx,xls,csv|max:5120',
        ]);

        $import = new UsersImport;
        Excel::import($import, $request->file('file'));

        $message = "Import hoàn tất. Thêm thành công {$import->successCount} tài khoản.";
        if ($import->activationLinksSent > 0) {
            $message .= " Đã gửi {$import->activationLinksSent} liên kết kích hoạt qua email.";
        }

        return response()->json([
            'message' => $message,
            'success_count' => $import->successCount,
            'activation_links_sent' => $import->activationLinksSent,
            'errors' => $import->errors,
        ]);
    }
}
