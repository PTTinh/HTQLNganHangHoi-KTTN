<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Role;
use App\Exports\UserTemplateExport;
use App\Http\Controllers\Controller;
use App\Imports\UsersImport;
use App\Models\User;
use App\Services\AccountEmailService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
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

        $users = $query->orderBy('id', 'desc')->paginate($request->input('per_page', 15));

        return response()->json($users);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:100',
            'email' => 'required|email|max:150|unique:users,email',
            'password' => 'required|string|min:6',
            'role' => ['required', Rule::enum(Role::class)],
            'student_code' => 'nullable|string|max:50|unique:users,student_code',
            'status' => 'nullable|in:active,locked',
        ]);

        $validated['password'] = Hash::make($validated['password']);
        $validated['status'] = $validated['status'] ?? 'active';

        $user = User::create($validated);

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

        $validated = $request->validate([
            'full_name' => 'required|string|max:100',
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::enum(Role::class)],
            'student_code' => ['nullable', 'string', 'max:50', Rule::unique('users', 'student_code')->ignore($user->id)],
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

        $user = DB::transaction(function () use ($id, $validated) {
            $user = User::query()->lockForUpdate()->findOrFail($id);
            $emailChanged = AccountEmailService::normalize($user->email) !== AccountEmailService::normalize($validated['email']);
            if ($emailChanged || isset($validated['password']) || $validated['status'] === 'locked') {
                $this->emails->invalidateCredentials($user);
            }
            if ($emailChanged) {
                $user->email_verified_at = null;
            }
            $user->fill($validated)->save();

            return $user;
        });

        return response()->json([
            'message' => 'Cập nhật tài khoản thành công.',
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
            'password' => 'nullable|string|min:6',
        ]);

        $customPassword = $validated['password'] ?? null;
        $newPassword = $customPassword ?? '123456';
        DB::transaction(function () use ($user, $newPassword) {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            $lockedUser->password = Hash::make($newPassword);
            $lockedUser->save();
            $this->emails->invalidateCredentials($lockedUser);
        });

        return response()->json([
            'message' => "Đã đặt lại mật khẩu cho tài khoản {$user->email}.",
            'default_password' => $customPassword ? null : '123456',
        ]);
    }

    public function import(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|mimes:xlsx,xls,csv|max:5120',
        ]);

        $import = new UsersImport;
        Excel::import($import, $request->file('file'));

        return response()->json([
            'message' => "Import hoàn tất. Thêm thành công {$import->successCount} tài khoản.",
            'success_count' => $import->successCount,
            'errors' => $import->errors,
        ]);
    }
}
