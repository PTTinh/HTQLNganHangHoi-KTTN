<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     * @param  string  ...$roles
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'Chưa đăng nhập.'], Response::HTTP_UNAUTHORIZED);
        }

        if ($user->status === 'locked') {
            return response()->json(['message' => 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.'], Response::HTTP_FORBIDDEN);
        }

        if ($user->email_verification_required && ! $user->email_verified_at) {
            return response()->json([
                'message' => 'Vui lòng xác minh email trước khi tiếp tục.',
                'code' => 'EMAIL_VERIFICATION_REQUIRED',
            ], Response::HTTP_FORBIDDEN);
        }

        $userRole = is_object($user->role) ? $user->role->value : (string) $user->role;

        if (!empty($roles) && !in_array($userRole, $roles, true)) {
            return response()->json(['message' => 'Bạn không có quyền thực hiện chức năng này.'], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}

