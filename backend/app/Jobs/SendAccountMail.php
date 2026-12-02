<?php

namespace App\Jobs;

use App\Mail\AccountMessage;
use App\Models\User;
use App\Services\AccountEmailService;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use RuntimeException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class SendAccountMail implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 20;

    public array $backoff = [15, 60];

    public const RESET = 'password_reset';

    public const ACTIVATE = 'account_activate';

    public const PASSWORD_CHANGED = 'password_changed';

    public const EMAIL_CHANGED = 'email_changed';

    public function __construct(
        public int $userId,
        public string $email,
        public string $purpose,
        public ?string $secret = null,
        public ?string $version = null,
    ) {}

    public static function enqueue(User $user, string $email, string $purpose, ?string $secret = null, ?string $version = null): void
    {
        // The database queue and account changes use the same database transaction.
        self::dispatch($user->id, $email, $purpose, $secret, $version)
            ->onConnection('database')->onQueue('account-mail')->beforeCommit();
    }

    public function handle(AccountEmailService $emails): void
    {
        if ($this->version !== null) {
            $user = User::find($this->userId);
            if (! $user || ! $emails->canDeliverCode($user, $this->purpose, $this->email, $this->version)) {
                return;
            }
        }

        if ($this->purpose === self::RESET) {
            $user = User::find($this->userId);
            if (! $user?->isActive() || ! $user->email_verified_at
                || AccountEmailService::normalize($user->email) !== $this->email
                || ! Password::tokenExists($user, $this->secret)) {
                return;
            }
        }

        if ($this->purpose === self::ACTIVATE) {
            $user = User::find($this->userId);
            if (! $user?->isActive()
                || AccountEmailService::normalize($user->email) !== $this->email
                || ! Password::tokenExists($user, $this->secret)) {
                return;
            }
        }

        $this->deliver();
    }

    private function deliver(): void
    {
        [$subject, $body] = match ($this->purpose) {
            AccountEmailService::VERIFY => [
                'Xác minh email Exam System',
                "Mã xác minh email của bạn là {$this->secret}. Mã hết hạn sau 10 phút.",
            ],
            AccountEmailService::CHANGE => [
                'Xác nhận email mới trên Exam System',
                "Mã xác nhận địa chỉ mới của bạn là {$this->secret}. Mã hết hạn sau 10 phút.",
            ],
            self::RESET => [
                'Đặt lại mật khẩu Exam System',
                "Mở liên kết sau để đặt lại mật khẩu trong vòng 30 phút:\n".$this->resetUrl(),
            ],
            self::ACTIVATE => [
                'Kích hoạt tài khoản Exam System',
                "Tài khoản của bạn đã được tạo trên Exam System. Mở liên kết sau để đặt mật khẩu và kích hoạt tài khoản trong vòng 30 phút:\n".$this->resetUrl(),
            ],
            self::PASSWORD_CHANGED => [
                'Mật khẩu Exam System đã thay đổi',
                'Mật khẩu tài khoản của bạn vừa được thay đổi.',
            ],
            self::EMAIL_CHANGED => [
                'Địa chỉ email Exam System đã thay đổi',
                'Địa chỉ email đăng nhập của tài khoản vừa được thay đổi.',
            ],
        };

        if (config('mail.mailers.'.config('mail.default').'.transport') === 'log') {
            throw new RuntimeException('Account email requires a mail transport that does not log message contents.');
        }

        // Avoid persisting provider exceptions that may include recipient addresses.
        try {
            Mail::to($this->email)->send(new AccountMessage($subject, $body));
        } catch (TransportExceptionInterface $error) {
            $status = (int) $error->getCode();
            $details = match (true) {
                $status === 534 || $status === 535 => " (SMTP {$status}, check the account credentials or app password)",
                $status >= 400 && $status <= 599 => " (SMTP {$status})",
                default => '',
            };

            throw new RuntimeException("Account email transport failed{$details}.");
        }
    }

    private function resetUrl(): string
    {
        $fragment = http_build_query(['email' => $this->email, 'token' => $this->secret], '', '&', PHP_QUERY_RFC3986);

        return rtrim(config('app.frontend_url'), '/').'/reset-password#'.$fragment;
    }
}
