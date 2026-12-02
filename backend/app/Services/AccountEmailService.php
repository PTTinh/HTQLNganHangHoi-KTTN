<?php

namespace App\Services;

use App\Jobs\SendAccountMail;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

class AccountEmailService
{
    public const VERIFY = 'verify';

    public const CHANGE = 'change';

    public const PENDING_REGISTRATION_TTL_MINUTES = 30;

    public static function normalize(string $email): string
    {
        return Str::lower(trim($email));
    }

    public function registrationVerificationProof(User $user): ?string
    {
        if (! $user->isActive() || ! $user->isPendingRegistration() || $user->isPendingRegistrationExpired()) {
            return null;
        }

        return hash_hmac('sha256', implode("\0", [
            'registration-verification',
            $user->id,
            self::normalize($user->email),
            $user->getAuthPassword(),
            $user->pending_registration_expires_at->getTimestamp(),
        ]), config('app.key'));
    }

    public function pruneExpiredPendingRegistrations(?string $email = null, ?string $studentCode = null, ?int $exceptUserId = null): int
    {
        $normalizedEmail = $email !== null ? self::normalize($email) : '';
        $trimmedCode = $studentCode !== null ? trim($studentCode) : '';
        if (($email !== null || $studentCode !== null) && $normalizedEmail === '' && $trimmedCode === '') {
            return 0;
        }

        $query = User::query()
            ->where('email_verification_required', true)
            ->whereNull('email_verified_at')
            ->whereNotNull('pending_registration_expires_at')
            ->where('pending_registration_expires_at', '<=', now())
            ->where('student_code_verified', false)
            ->whereDoesntHave('classroomMemberships')
            ->whereDoesntHave('tokens')
            ->whereDoesntHave('examAttempts')
            ->whereDoesntHave('taughtClassrooms')
            ->whereDoesntHave('createdExams');

        if ($exceptUserId !== null) {
            $query->whereKeyNot($exceptUserId);
        }

        if ($normalizedEmail !== '' || $trimmedCode !== '') {
            $query->where(function ($q) use ($normalizedEmail, $trimmedCode) {
                if ($normalizedEmail !== '' && $trimmedCode !== '') {
                    $q->where('email', $normalizedEmail)->orWhere('student_code', $trimmedCode);
                } elseif ($normalizedEmail !== '') {
                    $q->where('email', $normalizedEmail);
                } else {
                    $q->where('student_code', $trimmedCode);
                }
            });
        }

        return $query->delete();
    }

    // Call while holding the user's row lock, or inside the transaction creating the user.
    public function issue(User $user, string $purpose, string $email): bool
    {
        $codes = $this->codes($user, $purpose);
        $previous = $codes->first();
        if ($previous && now()->subMinute()->lt($previous->sent_at)) {
            return false;
        }

        do {
            $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        } while ($previous && hash_equals(
            $previous->digest,
            $this->digest($user, $purpose, $previous->email, $previous->version, $code),
        ));
        $version = (string) Str::uuid();
        $codes->updateOrInsert(
            ['user_id' => $user->id, 'purpose' => $purpose],
            [
                'email' => $email,
                'version' => $version,
                'digest' => $this->digest($user, $purpose, $email, $version, $code),
                'attempts' => 0,
                'sent_at' => now(),
                'expires_at' => now()->addMinutes(10),
            ],
        );
        SendAccountMail::enqueue($user, $email, $purpose, $code, $version);

        return true;
    }

    // Commit failed attempts as well as successful consumption.
    public function consume(User $user, string $purpose, string $email, string $code): bool
    {
        $codes = $this->codes($user, $purpose)->where('expires_at', '>', now())->where('attempts', '<', 5);
        $challenge = (clone $codes)->first();
        if (! $challenge) {
            return false;
        }

        if ($challenge->email !== $email || ! hash_equals(
            $challenge->digest,
            $this->digest($user, $purpose, $email, $challenge->version, $code),
        )) {
            $codes->increment('attempts');

            return false;
        }

        $codes->delete();

        return true;
    }

    public function canDeliverCode(User $user, string $purpose, string $email, string $version): bool
    {
        return $user->isActive()
            && ($purpose !== self::VERIFY || (! $user->email_verified_at && self::normalize($user->email) === $email))
            && $this->codes($user, $purpose)
                ->where('version', $version)
                ->where('email', $email)
                ->where('expires_at', '>', now())
                ->where('attempts', '<', 5)
                ->exists();
    }

    public function invalidateCredentials(User $user, ?int $keepToken = null): void
    {
        Password::deleteToken($user);
        DB::table('account_email_codes')->where('user_id', $user->id)->delete();
        $user->tokens()->when($keepToken !== null, fn ($query) => $query->whereKeyNot($keepToken))->delete();
    }

    private function codes(User $user, string $purpose): Builder
    {
        return DB::table('account_email_codes')->where('user_id', $user->id)->where('purpose', $purpose);
    }

    private function digest(User $user, string $purpose, string $email, string $version, string $code): string
    {
        return hash_hmac('sha256', implode("\0", [$user->id, $purpose, $email, $version, $code]), config('app.key'));
    }
}
