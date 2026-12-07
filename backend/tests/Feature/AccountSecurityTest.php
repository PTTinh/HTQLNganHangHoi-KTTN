<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Jobs\SendAccountMail;
use App\Mail\AccountMessage;
use App\Models\User;
use App\Services\AccountEmailService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Queue;
use RuntimeException;
use Symfony\Component\Mailer\Exception\TransportException;
use Tests\TestCase;

class AccountSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_teacher_registration_requires_verified_email_and_admin_approval(): void
    {
        Queue::fake();
        $credentials = ['email' => 'new-teacher@example.com', 'password' => 'start123'];
        $registration = $this->postJson('/api/auth/register', $credentials + [
            'full_name' => 'Giáo viên mới',
            'role' => 'teacher',
            'password_confirmation' => 'start123',
            'terms_accepted' => true,
        ])->assertCreated()->assertJsonPath('role', 'teacher')->assertJsonMissingPath('access_token');
        $teacher = User::where('email', $credentials['email'])->firstOrFail();
        $approve = "/api/admin/users/{$teacher->id}/approve-teacher-registration";
        $admin = User::factory()->create(['role' => Role::Admin]);
        $adminHeaders = ['Authorization' => 'Bearer '.$admin->createToken('test')->plainTextToken];
        $student = User::factory()->create(['role' => Role::Student]);
        $studentHeaders = ['Authorization' => 'Bearer '.$student->createToken('test')->plainTextToken];

        $this->patchJson($approve, [], $studentHeaders)->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->patchJson($approve, [], $adminHeaders)->assertUnprocessable();
        $this->postJson('/api/auth/login', $credentials)->assertForbidden()
            ->assertJsonPath('code', 'EMAIL_VERIFICATION_REQUIRED')
            ->assertJsonMissingPath('access_token');

        $code = $this->lastMail(AccountEmailService::VERIFY)->secret;
        $this->postJson('/api/auth/email/verification/confirm', [
            'email' => $teacher->email,
            'code' => $code,
            'role' => 'teacher',
        ])->assertUnprocessable()->assertJsonValidationErrors('role');
        $this->postJson('/api/auth/email/verification/confirm', [
            'email' => $teacher->email,
            'code' => $code,
            'verification_proof' => $registration->json('verification_proof'),
        ])->assertNoContent();
        $this->postJson('/api/auth/login', $credentials)->assertForbidden()
            ->assertJsonPath('code', 'TEACHER_APPROVAL_PENDING')
            ->assertJsonMissingPath('access_token');
        $this->assertSame(0, $teacher->tokens()->count());

        $this->patchJson("/api/admin/users/{$teacher->id}/toggle-status", [], $adminHeaders)->assertOk();
        $this->patchJson($approve, [], $adminHeaders)->assertUnprocessable();
        $this->patchJson("/api/admin/users/{$teacher->id}/toggle-status", [], $adminHeaders)->assertOk();
        $this->assertTrue($teacher->fresh()->teacher_approval_pending);

        $this->patchJson($approve, [], $adminHeaders)->assertOk()
            ->assertJsonPath('user.teacher_approval_pending', false);
        $this->patchJson($approve, [], $adminHeaders)->assertOk();
        $this->postJson('/api/auth/login', $credentials)->assertOk()
            ->assertJsonPath('user.role', 'teacher')->assertJsonStructure(['access_token']);
    }

    public function test_recovering_pending_teacher_registration_preserves_role_and_approval_requirement(): void
    {
        Queue::fake();
        $email = 'teacher-recovery@example.com';
        $this->postJson('/api/auth/register', [
            'email' => $email,
            'full_name' => 'Giáo viên mới',
            'role' => 'teacher',
            'password' => 'before123',
            'password_confirmation' => 'before123',
            'terms_accepted' => true,
        ])->assertCreated();

        $this->postJson('/api/auth/email/verification/confirm', [
            'email' => $email,
            'code' => $this->lastMail(AccountEmailService::VERIFY)->secret,
            'password' => 'after123',
            'password_confirmation' => 'after123',
            'full_name' => 'Giáo viên xác minh',
            'student_code' => 'STUDENT-ONLY',
        ])->assertNoContent();
        $this->assertDatabaseHas('users', [
            'email' => $email,
            'role' => 'teacher',
            'full_name' => 'Giáo viên xác minh',
            'student_code' => null,
            'teacher_approval_pending' => true,
        ]);
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'after123'])
            ->assertForbidden()->assertJsonPath('code', 'TEACHER_APPROVAL_PENDING');
    }

    public function test_registration_requires_current_code_before_issuing_a_token(): void
    {
        Queue::fake();
        Mail::fake();
        $email = 'registration@example.com';
        $registration = $this->postJson('/api/auth/register', [
            'full_name' => 'Người dùng mới',
            'email' => $email,
            'password' => 'start123',
            'password_confirmation' => 'start123',
            'terms_accepted' => true,
        ])->assertCreated()->assertJsonMissingPath('access_token');
        $proof = $registration->json('verification_proof');
        $this->assertMatchesRegularExpression('/^[a-f0-9]{64}$/D', $proof);
        $user = User::where('email', $email)->firstOrFail();

        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'wrong-password'])
            ->assertUnprocessable()->assertJsonMissingPath('verification_proof');
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'start123'])
            ->assertForbidden()
            ->assertJsonPath('code', 'EMAIL_VERIFICATION_REQUIRED')
            ->assertJsonPath('verification_proof', $proof)
            ->assertJsonMissingPath('access_token');
        $first = $this->lastMail(AccountEmailService::VERIFY);
        $this->postJson('/api/auth/email/verification/resend', ['email' => $email])->assertAccepted();
        Queue::assertPushed(SendAccountMail::class, 1);

        $this->travel(61)->seconds();
        $this->postJson('/api/auth/email/verification/resend', ['email' => $email])->assertAccepted();
        $latest = $this->lastMail(AccountEmailService::VERIFY);
        $first->handle(app(AccountEmailService::class));
        Mail::assertNothingSent();
        $latest->handle(app(AccountEmailService::class));
        Mail::assertSent(AccountMessage::class, fn (AccountMessage $mail) => $mail->hasTo($email));

        $this->postJson('/api/auth/email/verification/confirm', [
            'email' => $email,
            'code' => $first->secret,
            'verification_proof' => $proof,
        ])->assertUnprocessable()->assertJsonValidationErrors('code');
        $this->verify($email, $latest->secret)->assertUnprocessable()->assertJsonValidationErrors('password');
        $confirmation = [
            'email' => $email,
            'code' => $latest->secret,
            'verification_proof' => $proof,
        ];
        $this->postJson('/api/auth/email/verification/confirm', $confirmation)->assertNoContent();
        $this->assertSame($user->password, $user->fresh()->password);
        $this->assertSame(0, $user->tokens()->count());
        $this->postJson('/api/auth/email/verification/confirm', $confirmation)->assertUnprocessable();
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'start123'])
            ->assertOk()->assertJsonStructure(['access_token', 'user' => ['email_verified_at']]);
    }

    public function test_registration_verification_proof_rejects_other_accounts_and_expired_registrations(): void
    {
        Queue::fake();
        $registration = [
            'full_name' => 'Người dùng mới',
            'password' => 'start123',
            'password_confirmation' => 'start123',
            'terms_accepted' => true,
        ];
        $first = $this->postJson('/api/auth/register', $registration + ['email' => 'first@example.com'])
            ->assertCreated()->json('verification_proof');

        $email = 'second@example.com';
        $second = $this->postJson('/api/auth/register', $registration + ['email' => $email])
            ->assertCreated()->json('verification_proof');
        $confirmation = ['email' => $email, 'code' => $this->lastMail(AccountEmailService::VERIFY)->secret];

        foreach ([$first, str_repeat('0', 64)] as $invalidProof) {
            $this->postJson('/api/auth/email/verification/confirm', $confirmation + ['verification_proof' => $invalidProof])
                ->assertUnprocessable()->assertJsonValidationErrors('verification_proof');
        }

        $this->postJson('/api/auth/email/verification/confirm', $confirmation + [
            'verification_proof' => $second,
            'full_name' => 'Tên khác',
        ])->assertUnprocessable()->assertJsonValidationErrors('verification_proof');

        $this->assertDatabaseHas('users', ['email' => $email, 'email_verified_at' => null]);
        $this->assertDatabaseHas('account_email_codes', ['email' => $email, 'attempts' => 0]);

        $this->travel(AccountEmailService::PENDING_REGISTRATION_TTL_MINUTES)->minutes();
        $this->postJson('/api/auth/email/verification/confirm', $confirmation + ['verification_proof' => $second])
            ->assertUnprocessable()->assertJsonValidationErrors('verification_proof');
    }

    public function test_legacy_user_can_log_in_and_failed_attempts_and_expiry_invalidate_codes(): void
    {
        Queue::fake();
        $user = User::factory()->unverified()->create();
        $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()->assertJsonPath('user.email_verified_at', null);
        $this->signIn($user);
        $this->postJson('/api/auth/email/verification/send')->assertAccepted();
        $secret = $this->lastMail(AccountEmailService::VERIFY)->secret;
        $wrongCode = $secret === '000000' ? '000001' : '000000';
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->verify($user->email, $wrongCode)->assertUnprocessable();
        }
        $this->verify($user->email, $secret)->assertUnprocessable();
        $this->travel(61)->seconds();
        $this->postJson('/api/auth/email/verification/send')->assertAccepted();
        $secret = $this->lastMail(AccountEmailService::VERIFY)->secret;
        $this->travel(11)->minutes();
        $this->verify($user->email, $secret)->assertUnprocessable();
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_email_change_rechecks_uniqueness_and_revokes_old_credentials(): void
    {
        Queue::fake();
        $user = User::factory()->create();
        $oldEmail = $user->email;
        $newEmail = 'New@example.com';
        $credentials = ['new_email' => $newEmail, 'current_password' => 'password'];
        $this->signIn($user);
        $user->createToken('other-browser');
        Password::createToken($user);

        $this->postJson('/api/auth/email/change/request', ['current_password' => 'wrong'] + $credentials)
            ->assertUnprocessable()->assertJsonValidationErrors('current_password');
        $this->postJson('/api/auth/email/change/request', $credentials)->assertAccepted();
        $job = $this->lastMail(AccountEmailService::CHANGE);
        $this->assertSame(strtolower($newEmail), $job->email);
        $this->assertSame($oldEmail, $user->fresh()->email);
        $taken = User::factory()->create(['email' => strtolower($newEmail)]);
        $payload = ['new_email' => $newEmail, 'code' => $job->secret];
        $this->postJson('/api/auth/email/change/confirm', $payload)->assertUnprocessable()->assertJsonValidationErrors('new_email');
        $taken->delete();
        $this->postJson('/api/auth/email/change/confirm', $payload)->assertNoContent();

        $this->assertSame(strtolower($newEmail), $user->fresh()->email);
        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->assertSame($oldEmail, $this->lastMail(SendAccountMail::EMAIL_CHANGED)->email);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $oldEmail]);
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_password_recovery_is_generic_and_uses_one_time_links(): void
    {
        Queue::fake();
        Mail::fake();
        $user = User::factory()->create();
        $locked = User::factory()->create(['status' => 'locked']);
        $unverified = User::factory()->unverified()->create();
        $user->createToken('active-session');
        $response = $this->postJson('/api/auth/forgot-password', ['email' => $user->email])->assertAccepted();
        foreach ([$locked->email, $unverified->email, 'unknown@example.com'] as $email) {
            $this->postJson('/api/auth/forgot-password', ['email' => $email])->assertAccepted()->assertExactJson($response->json());
        }
        Queue::assertPushed(SendAccountMail::class, 1);
        $link = $this->lastMail(SendAccountMail::RESET);
        config(['app.frontend_url' => 'https://exam.example.com']);
        $link->handle(app(AccountEmailService::class));
        Mail::assertSent(AccountMessage::class, function (AccountMessage $mail) use ($user) {
            $this->assertStringContainsString('https://exam.example.com/reset-password#email=', $mail->render());

            return $mail->hasTo($user->email);
        });
        $payload = [
            'email' => $user->email,
            'token' => $link->secret,
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ];
        $this->postJson('/api/auth/reset-password', $payload)->assertOk();
        $this->postJson('/api/auth/reset-password', $payload)->assertUnprocessable()->assertJsonValidationErrors('token');
        $this->assertTrue(Hash::check('new-password', $user->fresh()->password));
        $this->assertSame(0, $user->tokens()->count());
        $this->assertSame($user->email, $this->lastMail(SendAccountMail::PASSWORD_CHANGED)->email);

        $this->postJson('/api/auth/forgot-password', ['email' => $user->email])->assertAccepted();
        $payload['token'] = $this->lastMail(SendAccountMail::RESET)->secret;
        $this->travel(31)->minutes();
        $this->postJson('/api/auth/reset-password', $payload)->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_signed_in_password_change_invalidates_reset_link_and_keeps_current_session(): void
    {
        Queue::fake();
        $user = User::factory()->create();
        $this->signIn($user);
        $user->createToken('other-browser');
        $reset = Password::createToken($user);

        $this->putJson('/api/auth/password', [
            'current_password' => 'password',
            'new_password' => 'new-password',
            'new_password_confirmation' => 'new-password',
        ])->assertOk();
        $this->assertFalse(Password::tokenExists($user, $reset));
        $this->assertSame(1, $user->tokens()->count());
        $this->getJson('/api/auth/me')->assertOk();
        $this->assertSame($user->email, $this->lastMail(SendAccountMail::PASSWORD_CHANGED)->email);
    }

    public function test_admin_email_edit_clears_verification_and_queued_credentials(): void
    {
        Queue::fake();
        $target = User::factory()->create(['role' => 'student']);
        $target->createToken('student');
        Password::createToken($target);
        $this->signIn(User::factory()->create(['role' => 'admin']));
        $this->putJson("/api/admin/users/{$target->id}", [
            'full_name' => $target->full_name,
            'email' => 'edited@example.com',
            'role' => 'student',
            'status' => 'active',
        ])->assertOk();
        $this->assertNull($target->fresh()->email_verified_at);
        $this->assertSame(0, $target->tokens()->count());
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $target->email]);
    }

    public function test_database_queue_stores_encrypted_account_mail(): void
    {
        $email = 'payload@example.com';
        $this->postJson('/api/auth/register', [
            'full_name' => 'Người dùng mới',
            'email' => $email,
            'password' => 'start123',
            'password_confirmation' => 'start123',
            'terms_accepted' => true,
        ])->assertCreated();
        $payload = DB::table('jobs')->where('queue', 'account-mail')->value('payload');
        $this->assertNotNull($payload);
        $this->assertStringNotContainsString($email, $payload);
        $this->assertSame(64, strlen(DB::table('account_email_codes')->value('digest')));
    }

    public function test_account_mail_worker_delivers_verification_change_and_reset_requests(): void
    {
        Mail::fake();
        config(['app.frontend_url' => 'https://exam.example.com']);
        $verifyUser = User::factory()->unverified()->create();
        $resetUser = User::factory()->create();
        $newEmail = 'change-destination@example.com';
        $this->signIn($verifyUser);

        $this->postJson('/api/auth/email/verification/send')->assertAccepted();
        $this->postJson('/api/auth/email/change/request', [
            'new_email' => $newEmail,
            'current_password' => 'password',
        ])->assertAccepted();
        $this->postJson('/api/auth/forgot-password', ['email' => $resetUser->email])->assertAccepted();

        $jobs = DB::table('jobs')->where('queue', 'account-mail');
        $this->assertSame(3, $jobs->count());
        Mail::assertNothingSent();

        for ($index = 0; $index < 3; $index++) {
            $this->assertSame(0, Artisan::call('queue:work', [
                'connection' => 'database',
                '--queue' => 'account-mail',
                '--once' => true,
            ]));
        }

        $this->assertSame(0, $jobs->count());
        Mail::assertSentCount(3);
        Mail::assertSent(AccountMessage::class, fn (AccountMessage $mail) => $mail->hasTo($verifyUser->email));
        Mail::assertSent(AccountMessage::class, fn (AccountMessage $mail) => $mail->hasTo($newEmail));
        Mail::assertSent(AccountMessage::class, fn (AccountMessage $mail) => $mail->hasTo($resetUser->email)
            && str_contains($mail->render(), 'https://exam.example.com/reset-password#email='));
    }

    public function test_account_mail_reports_smtp_status_without_provider_details(): void
    {
        $email = 'destination@example.com';
        Mail::shouldReceive('to')->once()->with($email)
            ->andThrow(new TransportException("Authentication rejected for {$email}", 535));
        $job = new SendAccountMail(1, $email, SendAccountMail::PASSWORD_CHANGED);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessageMatches('/^Account email transport failed \(SMTP 535, check the account credentials or app password\)\.$/D');

        $job->handle(app(AccountEmailService::class));
    }

    public function test_authenticated_user_can_verify_email_with_spaced_code_and_send_returns_already_verified(): void
    {
        Queue::fake();
        $user = User::factory()->unverified()->create();
        $this->signIn($user);

        $this->postJson('/api/auth/email/verification/send')->assertAccepted();
        $secret = $this->lastMail(AccountEmailService::VERIFY)->secret;
        $spacedCode = ' '.substr($secret, 0, 3).' '.substr($secret, 3, 3).' ';

        $this->postJson('/api/auth/email/verification/confirm', [
            'email' => $user->email,
            'code' => $spacedCode,
        ])->assertNoContent();

        $this->assertNotNull($user->fresh()->email_verified_at);

        $this->postJson('/api/auth/email/verification/send')
            ->assertOk()
            ->assertJsonPath('already_verified', true);
    }

    public function test_email_change_rejects_same_current_email(): void
    {
        Queue::fake();
        $user = User::factory()->create(['email' => 'current@example.com']);
        $this->signIn($user);

        $this->postJson('/api/auth/email/change/request', [
            'new_email' => ' Current@Example.com ',
            'current_password' => 'password',
        ])->assertUnprocessable()->assertJsonValidationErrors('new_email');
    }

    public function test_me_includes_session_count_and_revoke_other_sessions_preserves_current_token(): void
    {
        $user = User::factory()->create();
        $this->signIn($user);
        $user->createToken('tablet');
        $user->createToken('mobile');

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.active_sessions_count', 3)
            ->assertJsonStructure(['user' => ['id', 'created_at', 'email_verification_required', 'active_sessions_count']]);

        $this->postJson('/api/auth/sessions/revoke-others')
            ->assertOk()
            ->assertJsonPath('revoked_count', 2)
            ->assertJsonPath('active_sessions_count', 1);

        $this->assertSame(1, $user->tokens()->count());
        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.active_sessions_count', 1);
    }

    private function lastMail(string $purpose): SendAccountMail
    {
        return Queue::pushed(SendAccountMail::class, fn (SendAccountMail $job) => $job->purpose === $purpose)->last();
    }

    private function signIn(User $user): void
    {
        $this->withToken($user->createToken('test-browser')->plainTextToken);
    }

    private function verify(string $email, string $code)
    {
        return $this->postJson('/api/auth/email/verification/confirm', compact('email', 'code'));
    }
}
