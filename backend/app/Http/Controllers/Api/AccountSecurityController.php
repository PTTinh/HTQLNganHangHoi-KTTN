<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Jobs\SendAccountMail;
use App\Models\User;
use App\Services\AccountEmailService;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AccountSecurityController extends Controller
{
    public function __construct(private AccountEmailService $emails) {}

    public function resendVerification(Request $request): JsonResponse
    {
        $email = $this->email($request);
        DB::transaction(function () use ($email) {
            $user = $this->activeUserByEmail($email);
            if ($user && $user->isPendingRegistrationExpired()) {
                $this->emails->pruneExpiredPendingRegistrations($email);

                return;
            }
            if ($user && $user->email_verification_required && ! $user->email_verified_at) {
                $this->emails->issue($user, AccountEmailService::VERIFY, $email);
            }
        });

        return response()->json(['message' => 'Nếu tài khoản đang chờ xác minh, mã sẽ được gửi đến email này.'], 202);
    }

    public function sendVerification(Request $request): JsonResponse
    {
        $alreadyVerified = false;

        DB::transaction(function () use ($request, &$alreadyVerified) {
            $user = $this->lockAccount($request);
            if ($user->email_verified_at !== null) {
                $alreadyVerified = true;

                return;
            }
            if (! $this->emails->issue(
                $user,
                AccountEmailService::VERIFY,
                AccountEmailService::normalize($user->email),
            )) {
                $this->tooSoon();
            }
        });

        if ($alreadyVerified) {
            return response()->json([
                'message' => 'Email tài khoản này đã được xác minh.',
                'already_verified' => true,
            ]);
        }

        return response()->json(['message' => 'Hãy kiểm tra hộp thư để nhận mã xác minh.'], 202);
    }

    public function confirmVerification(Request $request): Response
    {
        $email = $this->email($request);
        $code = $this->code($request);
        $takeover = $request->validate([
            'verification_proof' => 'nullable|string|regex:/^[a-f0-9]{64}$/D|prohibits:password,password_confirmation,full_name,role,student_code',
            'full_name' => 'nullable|string|min:2|max:100',
            'role' => ['nullable', Rule::in([Role::Student->value])],
            'student_code' => 'nullable|string|max:50',
            'password' => 'nullable|string|min:6|max:100|confirmed',
        ], [
            'verification_proof.regex' => 'Vui lòng đăng nhập để tiếp tục xác minh đăng ký.',
            'verification_proof.prohibits' => 'Yêu cầu xác minh đăng ký chỉ cần địa chỉ email và mã xác minh.',
            'full_name.min' => 'Họ và tên phải có ít nhất 2 ký tự.',
            'full_name.max' => 'Họ và tên tối đa 100 ký tự.',
            'role.in' => 'Đăng ký công khai chỉ dành cho Học sinh / Sinh viên. Tài khoản Giáo viên do Quản trị viên cấp.',
            'student_code.max' => 'Mã học sinh / sinh viên tối đa 50 ký tự.',
            'password.min' => 'Mật khẩu phải có ít nhất 6 ký tự.',
            'password.confirmed' => 'Xác nhận mật khẩu không khớp.',
        ]);

        $verificationProof = $takeover['verification_proof'] ?? null;
        $hasProfileChanges = $request->filled('full_name')
            || $request->filled('role')
            || $request->exists('student_code');

        $verified = DB::transaction(function () use ($request, $email, $code, $takeover, $verificationProof, $hasProfileChanges) {
            $user = $this->activeUserByEmail($email);
            if ($verificationProof !== null) {
                $expectedProof = $user ? $this->emails->registrationVerificationProof($user) : null;
                if ($expectedProof === null || ! hash_equals($expectedProof, $verificationProof)) {
                    throw ValidationException::withMessages([
                        'verification_proof' => 'Phiên xác minh đăng ký không còn hợp lệ. Vui lòng đăng nhập để tiếp tục.',
                    ]);
                }
            }

            if (! $user || $user->email_verified_at || $user->isPendingRegistrationExpired()) {
                return false;
            }
            if (! $this->emails->consume($user, AccountEmailService::VERIFY, $email, $code)) {
                return false;
            }

            if ($verificationProof === null && $user->email_verification_required && ($user->isPendingRegistration() || (int) $request->user('sanctum')?->id !== (int) $user->id)) {
                if (! isset($takeover['password'])) {
                    throw ValidationException::withMessages([
                        'password' => 'Vui lòng đặt mật khẩu để hoàn tất xác minh email.',
                    ]);
                }
                $user->password = Hash::make($takeover['password']);
                $this->emails->invalidateCredentials($user);
            }

            if ($verificationProof === null && $user->isPendingRegistration() && $hasProfileChanges) {
                $targetRole = Role::Student->value;

                $targetStudentCode = $user->student_code;
                if ($request->exists('student_code')) {
                    $trimmedCode = trim((string) ($takeover['student_code'] ?? ''));
                    $targetStudentCode = $trimmedCode !== '' ? $trimmedCode : null;
                }

                if ($targetStudentCode !== null) {
                    $this->emails->pruneExpiredPendingRegistrations(null, $targetStudentCode);
                    if (User::where('student_code', $targetStudentCode)->whereKeyNot($user->id)->exists()) {
                        throw ValidationException::withMessages([
                            'student_code' => 'Mã học sinh / sinh viên này đã tồn tại trên hệ thống.',
                        ]);
                    }
                }

                if (! empty($takeover['full_name'])) {
                    $user->full_name = trim((string) $takeover['full_name']);
                }
                $user->role = $targetRole;
                if ($user->student_code !== $targetStudentCode) {
                    $user->student_code_verified = false;
                }
                $user->student_code = $targetStudentCode;
            }

            $user->forceFill([
                'email_verified_at' => now(),
                'pending_registration_expires_at' => null,
            ])->save();

            return true;
        });

        if (! $verified) {
            $this->invalidCode();
        }

        return response()->noContent();
    }

    public function requestEmailChange(Request $request): JsonResponse
    {
        $email = $this->email($request, 'new_email');
        $data = $request->validate(['current_password' => 'required|string']);
        DB::transaction(function () use ($request, $email, $data) {
            $user = $this->lockAccount($request);
            if (! Hash::check($data['current_password'], $user->password)) {
                throw ValidationException::withMessages(['current_password' => 'Mật khẩu hiện tại không đúng.']);
            }
            if (AccountEmailService::normalize($user->email) === $email) {
                throw ValidationException::withMessages(['new_email' => 'Địa chỉ email mới phải khác email hiện tại.']);
            }
            $this->ensureNewEmailAvailable($email);
            if (! $this->emails->issue($user, AccountEmailService::CHANGE, $email)) {
                $this->tooSoon();
            }
        });

        return response()->json(['message' => 'Hãy kiểm tra email mới để nhận mã xác nhận.'], 202);
    }

    public function confirmEmailChange(Request $request): Response
    {
        $email = $this->email($request, 'new_email');
        $code = $this->code($request);
        try {
            $changed = DB::transaction(function () use ($request, $email, $code) {
                $user = $this->lockAccount($request);
                if (! $this->emails->consume($user, AccountEmailService::CHANGE, $email, $code)) {
                    return false;
                }

                $this->ensureNewEmailAvailable($email);
                $oldEmail = $user->email;
                $oldEmailVerified = $user->email_verified_at !== null;
                $this->emails->invalidateCredentials($user);
                $user->forceFill([
                    'email' => $email,
                    'email_verified_at' => now(),
                    'pending_registration_expires_at' => null,
                ])->save();
                if ($oldEmailVerified) {
                    SendAccountMail::enqueue($user, $oldEmail, SendAccountMail::EMAIL_CHANGED);
                }

                return true;
            });
        } catch (UniqueConstraintViolationException) {
            $this->emailUnavailable();
        }

        if (! $changed) {
            $this->invalidCode();
        }

        return response()->noContent();
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $email = $this->email($request);
        DB::transaction(function () use ($email) {
            Password::sendResetLink(
                $this->forgotCredentials($email),
                fn (User $user, string $token) => SendAccountMail::enqueue($user, $email, SendAccountMail::RESET, $token),
            );
        });

        return response()->json([
            'message' => 'Nếu email đã được xác minh và tài khoản đang hoạt động, hệ thống sẽ gửi liên kết đặt lại mật khẩu.',
        ], 202);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $email = $this->email($request);
        $data = $request->validate([
            'token' => 'required|string|max:255',
            'password' => 'required|string|min:6|max:100|confirmed',
        ], [
            'password.required' => 'Vui lòng nhập mật khẩu mới.',
            'password.min' => 'Mật khẩu phải có ít nhất 6 ký tự.',
            'password.max' => 'Mật khẩu chỉ được dài tối đa 100 ký tự.',
            'password.confirmed' => 'Xác nhận mật khẩu không khớp.',
        ]);
        $result = DB::transaction(fn () => Password::reset(
            $this->resetCredentials($email) + $data,
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                    'email_verified_at' => $user->email_verified_at ?? now(),
                    'pending_registration_expires_at' => null,
                ])->save();
                $this->emails->invalidateCredentials($user);
                event(new PasswordReset($user));
                SendAccountMail::enqueue($user, $user->email, SendAccountMail::PASSWORD_CHANGED);
            },
        ));

        if ($result !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['token' => 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.']);
        }

        return response()->json(['message' => 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập.']);
    }

    public function revokeOtherSessions(Request $request): JsonResponse
    {
        $revokedCount = DB::transaction(function () use ($request) {
            $user = $this->lockAccount($request);
            $currentTokenId = $request->user()->currentAccessToken()?->id;

            return $user->tokens()
                ->when($currentTokenId !== null, fn ($query) => $query->whereKeyNot($currentTokenId))
                ->delete();
        });

        return response()->json([
            'message' => $revokedCount > 0
                ? "Đã đăng xuất khỏi {$revokedCount} phiên đăng nhập khác."
                : 'Không có phiên đăng nhập nào khác cần đăng xuất.',
            'revoked_count' => $revokedCount,
            'active_sessions_count' => 1,
        ]);
    }

    private function forgotCredentials(string $email): array
    {
        return [
            'email' => $email,
            'status' => 'active',
            fn (Builder $query) => $query->whereNotNull('email_verified_at')->lockForUpdate(),
        ];
    }

    private function resetCredentials(string $email): array
    {
        return [
            'email' => $email,
            'status' => 'active',
            fn (Builder $query) => $query->lockForUpdate(),
        ];
    }

    private function lockAccount(Request $request): User
    {
        $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
        abort_unless($user->isActive(), 403, 'Tài khoản của bạn đã bị khóa.');
        abort_unless($user->tokens()->whereKey($request->user()->currentAccessToken()?->id)->exists(), 401);

        return $user;
    }

    private function activeUserByEmail(string $email): ?User
    {
        return User::where('email', $email)->where('status', 'active')->lockForUpdate()->first();
    }

    private function email(Request $request, string $field = 'email'): string
    {
        $validated = $request->validate([$field => 'required|string|email|max:150'], [
            "$field.required" => 'Vui lòng nhập địa chỉ email.',
            "$field.email" => 'Địa chỉ email không đúng định dạng.',
            "$field.max" => 'Địa chỉ email tối đa 150 ký tự.',
        ]);

        return AccountEmailService::normalize($validated[$field]);
    }

    private function code(Request $request): string
    {
        $rawCode = $request->input('code');
        if (is_string($rawCode)) {
            $request->merge(['code' => preg_replace('/\s+/', '', $rawCode)]);
        }

        return $request->validate(['code' => 'required|string|regex:/^[0-9]{6}$/D'], [
            'code.required' => 'Vui lòng nhập mã xác minh.',
            'code.regex' => 'Mã xác minh gồm 6 chữ số.',
        ])['code'];
    }

    private function ensureNewEmailAvailable(string $email): void
    {
        $this->emails->pruneExpiredPendingRegistrations($email);
        if (User::where('email', $email)->exists()) {
            $this->emailUnavailable();
        }
    }

    private function emailUnavailable(): never
    {
        throw ValidationException::withMessages(['new_email' => 'Địa chỉ email này đã được sử dụng.']);
    }

    private function tooSoon(): never
    {
        abort(429, 'Vui lòng chờ ít nhất 60 giây giữa các lần gửi mã.');
    }

    private function invalidCode(): never
    {
        throw ValidationException::withMessages([
            'code' => 'Mã xác minh không hợp lệ hoặc đã hết hạn. Bạn có thể yêu cầu mã mới.',
        ]);
    }
}
