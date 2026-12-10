<?php

namespace App\Providers;

use App\Services\AccountEmailService;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('exam-login', fn (Request $request) => Limit::perMinute(300)
            ->by('exam-login:'.$request->ip())
            ->response(fn (Request $request, array $headers) => response()->json([
                'message' => 'Mạng này gửi quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau.',
                'retry_after' => (int) ($headers['Retry-After'] ?? 60),
            ], 429, $headers)));
        RateLimiter::for('account-mail', fn (Request $request) => $this->accountLimits($request, 6));
        RateLimiter::for('account-confirm', fn (Request $request) => $this->accountLimits($request, 12));
    }

    private function accountLimits(Request $request, int $perAccount): array
    {
        $limit = fn (Limit $limit) => $limit->response(
            fn (Request $request, array $headers) => response()->json([
                'message' => 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.',
            ], 429, $headers),
        );
        $limits = [$limit(Limit::perMinute(30)->by('ip:'.$request->ip()))];
        if ($request->user()) {
            $limits[] = $limit(Limit::perMinutes(10, $perAccount)->by('user:'.$request->user()->id));
        }
        $email = $request->input('new_email', $request->input('email'));
        if (is_string($email) && filter_var(trim($email), FILTER_VALIDATE_EMAIL)) {
            $limits[] = $limit(Limit::perMinutes(10, $perAccount)->by(
                'email:'.hash('sha256', AccountEmailService::normalize($email)),
            ));
        }

        return $limits;
    }
}
