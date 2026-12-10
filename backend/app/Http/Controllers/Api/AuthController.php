<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Jobs\SendAccountMail;
use App\Models\User;
use App\Services\AccountEmailService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private AccountEmailService $emails) {}

    public function register(Request $request): JsonResponse
    {
        $studentCodeInput = trim((string) $request->input('student_code', ''));
        $roleInput = trim((string) $request->input('role', ''));

        $request->merge([
            'full_name' => trim((string) $request->input('full_name', '')),
            'email' => AccountEmailService::normalize((string) $request->input('email', '')),
            'role' => $roleInput !== '' ? $roleInput : Role::Student->value,
            'student_code' => $studentCodeInput !== '' ? $studentCodeInput : null,
        ]);

        $this->emails->pruneExpiredPendingRegistrations(
            $request->input('email'),
            $request->input('student_code')
        );

        try {
            $validated = $request->validate([
                'full_name' => 'required|string|min:2|max:100',
                'email' => 'required|email|max:150|unique:users,email',
                'role' => ['required', Rule::in([Role::Student->value, Role::Teacher->value])],
                'student_code' => 'prohibited_if:role,teacher|nullable|string|max:50|unique:users,student_code',
                'password' => 'required|string|min:6|max:100|confirmed',
                'terms_accepted' => 'accepted',
            ], [
                'full_name.required' => 'Vui lòng nhập họ và tên.',
                'full_name.min' => 'Họ và tên phải có ít nhất 2 ký tự.',
                'full_name.max' => 'Họ và tên tối đa 100 ký tự.',
                'email.required' => 'Vui lòng nhập địa chỉ email.',
                'email.email' => 'Địa chỉ email không đúng định dạng.',
                'email.unique' => 'Địa chỉ email này đã được đăng ký.',
                'role.in' => 'Vui lòng chọn vai trò Học viên hoặc Giáo viên.',
                'student_code.prohibited_if' => 'Tài khoản Giáo viên không sử dụng mã học viên.',
                'student_code.max' => 'Mã học sinh / sinh viên tối đa 50 ký tự.',
                'student_code.unique' => 'Mã học sinh / sinh viên này đã tồn tại trên hệ thống.',
                'password.required' => 'Vui lòng nhập mật khẩu.',
                'password.min' => 'Mật khẩu phải có ít nhất 6 ký tự.',
                'password.confirmed' => 'Xác nhận mật khẩu không khớp.',
                'terms_accepted.accepted' => 'Vui lòng đồng ý với Điều khoản sử dụng để đăng ký.',
            ]);
        } catch (ValidationException $e) {
            if (count($e->errors()) === 1 && array_key_exists('email', $e->errors())) {
                $existing = User::where('email', $request->input('email'))->first();
                if ($existing && $existing->isPendingRegistration()) {
                    return response()->json([
                        'message' => 'Email này đang có đăng ký chờ xác minh. Nếu bạn là chủ sở hữu email, hãy dùng mã xác minh để tiếp quản đăng ký hoặc thử lại sau khi đăng ký chờ hết hạn.',
                        'code' => 'PENDING_REGISTRATION_EXISTS',
                        'email' => $request->input('email'),
                        'errors' => [
                            'email' => ['Email này đang có đăng ký chờ xác minh. Bạn có thể xác minh và tiếp quản đăng ký bằng mã gửi tới email này.'],
                        ],
                    ], 422);
                }
            }

            throw $e;
        }

        $studentCode = $validated['student_code'] ?? null;

        $verificationProof = DB::transaction(function () use ($validated, $studentCode) {
            $user = new User([
                'full_name' => $validated['full_name'],
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'role' => $validated['role'],
                'student_code' => $studentCode,
                'status' => 'active',
            ]);
            $user->email_verification_required = true;
            $user->teacher_approval_pending = $validated['role'] === Role::Teacher->value;
            $user->student_code_verified = false;
            $user->pending_registration_expires_at = now()->addMinutes(AccountEmailService::PENDING_REGISTRATION_TTL_MINUTES);
            $user->save();
            $this->emails->issue($user, AccountEmailService::VERIFY, $user->email);

            return $this->emails->registrationVerificationProof($user);
        });

        return response()->json([
            'message' => 'Đăng ký thành công. Hãy kiểm tra email để xác minh tài khoản.',
            'email' => $validated['email'],
            'role' => $validated['role'],
            'email_verification_required' => true,
            'verification_proof' => $verificationProof,
        ], 201)->header('Cache-Control', 'no-store');
    }

    public function login(Request $request): JsonResponse
    {
        $request->merge(['email' => AccountEmailService::normalize((string) $request->input('email', ''))]);
        $validated = $request->validate([
            'email' => 'required|email|max:150',
            'password' => 'required|string|max:100',
        ]);

        $key = 'login-failed:'.hash('sha256', $validated['email']);
        if (RateLimiter::tooManyAttempts($key, 10)) {
            $retry = RateLimiter::availableIn($key);

            return response()->json([
                'message' => "Tài khoản có quá nhiều lần đăng nhập sai. Thử lại sau {$retry} giây.",
                'retry_after' => $retry,
            ], 429)->header('Retry-After', $retry);
        }

        return DB::transaction(function () use ($validated, $key) {
            $user = User::where('email', AccountEmailService::normalize($validated['email']))->lockForUpdate()->first();

            if (! $user || ! Hash::check($validated['password'], $user->password)) {
                RateLimiter::hit($key, 60);

                return response()->json([
                    'message' => 'Thông tin đăng nhập không chính xác.',
                    'errors' => ['email' => ['Thông tin đăng nhập không chính xác.']],
                ], 422);
            }

            RateLimiter::clear($key);

            if (! $user->isActive()) {
                return response()->json([
                    'message' => 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.',
                ], 403);
            }

            if ($user->isPendingRegistrationExpired()) {
                $this->emails->pruneExpiredPendingRegistrations($user->email);

                return response()->json([
                    'message' => 'Đăng ký chờ xác minh đã hết hạn. Vui lòng đăng ký lại.',
                    'code' => 'PENDING_REGISTRATION_EXPIRED',
                ], 403);
            }

            if ($user->email_verification_required && ! $user->email_verified_at) {
                return response()->json([
                    'message' => 'Vui lòng xác minh email trước khi đăng nhập.',
                    'code' => 'EMAIL_VERIFICATION_REQUIRED',
                    'role' => $user->role->value,
                    'verification_proof' => $this->emails->registrationVerificationProof($user),
                ], 403)->header('Cache-Control', 'no-store');
            }

            if ($user->teacher_approval_pending) {
                return response()->json([
                    'message' => 'Email đã được xác minh. Vui lòng chờ quản trị viên duyệt tài khoản Giáo viên.',
                    'code' => 'TEACHER_APPROVAL_PENDING',
                ], 403);
            }

            return response()->json([
                'message' => 'Đăng nhập thành công.',
                'access_token' => $user->createToken('auth_token')->plainTextToken,
                'token_type' => 'Bearer',
                'user' => $this->userPayload($user),
            ]);
        });
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Đăng xuất thành công.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->userPayload($request->user()),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'full_name' => 'required|string|max:100',
            'avatar_url' => 'nullable|string|max:255',
        ]);

        $user->update($validated);

        return response()->json([
            'message' => 'Cập nhật thông tin thành công.',
            'user' => $this->userPayload($user),
        ]);
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'full_name' => $user->full_name,
            'email' => $user->email,
            'email_verified_at' => $user->email_verified_at,
            'email_verification_required' => (bool) $user->email_verification_required,
            'role' => $user->role instanceof Role ? $user->role->value : (string) $user->role,
            'student_code' => $user->student_code,
            'student_code_verified' => (bool) $user->student_code_verified,
            'avatar_url' => $user->avatar_url,
            'status' => $user->status,
            'created_at' => $user->created_at,
            'updated_at' => $user->updated_at,
            'active_sessions_count' => $user->tokens()->count(),
        ];
    }

    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => 'required|string',
            'new_password' => 'required|string|min:6|max:100|confirmed',
        ]);

        DB::transaction(function () use ($request, $validated) {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            $tokenId = $request->user()->currentAccessToken()?->id;
            abort_unless($user->isActive(), 403, 'Tài khoản của bạn đã bị khóa.');
            abort_unless($user->tokens()->whereKey($tokenId)->exists(), 401);
            if (! Hash::check($validated['current_password'], $user->password)) {
                throw ValidationException::withMessages([
                    'current_password' => ['Mật khẩu hiện tại không đúng.'],
                ]);
            }

            $user->password = Hash::make($validated['new_password']);
            $user->save();
            $this->emails->invalidateCredentials($user, $tokenId);
            if ($user->email_verified_at) {
                SendAccountMail::enqueue($user, $user->email, SendAccountMail::PASSWORD_CHANGED);
            }
        });

        return response()->json([
            'message' => 'Đổi mật khẩu thành công.',
        ]);
    }
}
