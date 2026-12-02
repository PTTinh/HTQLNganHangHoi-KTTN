<?php

namespace Tests\Feature;

use App\Enums\AttemptStatus;
use App\Exports\ClassroomGradebookExport;
use App\Exports\ExamScoresExport;
use App\Jobs\SendAccountMail;
use App\Models\Classroom;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\QuestionFeedback;
use App\Models\Subject;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\AccountEmailService;
use App\Services\AttemptService;
use App\Services\GradebookService;
use App\Services\GradingService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Maatwebsite\Excel\Facades\Excel;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\TestCase;

class SecurityAndIntegrityRegressionTest extends TestCase
{
    use DatabaseMigrations;

    private User $admin;

    private User $teacher;

    private Subject $subject;

    private QuestionCategory $category;

    private Question $question;

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertSame('doan2_exam_test', config('database.connections.mysql.database'));

        $this->admin = User::create([
            'full_name' => 'Admin Test',
            'email' => 'admin@audit.test',
            'password' => 'password',
            'role' => 'admin',
            'status' => 'active',
        ]);
        $this->teacher = User::create([
            'full_name' => 'Teacher Test',
            'email' => 'teacher@audit.test',
            'password' => 'password',
            'role' => 'teacher',
            'status' => 'active',
        ]);
        $this->subject = Subject::create(['code' => 'AUD101', 'name' => 'Audit Subject']);
        $this->category = QuestionCategory::create([
            'subject_id' => $this->subject->id,
            'created_by' => $this->teacher->id,
            'name' => 'Audit Chapter',
        ]);
        $this->question = Question::create([
            'category_id' => $this->category->id,
            'created_by' => $this->teacher->id,
            'content' => 'Original question content',
            'explanation' => 'Original explanation',
            'difficulty' => 'remember',
            'visibility' => 'private',
            'is_active' => true,
        ]);
        $this->question->options()->createMany([
            ['label' => 'A', 'content' => 'Option A', 'is_correct' => true, 'sort_order' => 1],
            ['label' => 'B', 'content' => 'Option B', 'is_correct' => false, 'sort_order' => 2],
        ]);
    }

    private function createStudent(string $suffix, array $overrides = []): User
    {
        $user = new User(array_merge([
            'full_name' => "Student {$suffix}",
            'email' => "student{$suffix}@audit.test",
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ], $overrides));
        $user->student_code_verified = (bool) ($overrides['student_code_verified'] ?? false);
        $user->save();

        return $user;
    }

    private function createFixedExam(array $overrides = []): Exam
    {
        $exam = Exam::create(array_merge([
            'teacher_id' => $this->teacher->id,
            'subject_id' => $this->subject->id,
            'title' => 'Audit Exam',
            'exam_code' => 'AUD'.strtoupper(substr(uniqid(), -5)),
            'exam_type' => 'fixed',
            'duration_minutes' => 30,
            'start_time' => now()->subHour(),
            'end_time' => now()->addHour(),
            'status' => 'published',
            'review_mode' => 'after_closed',
            'shuffle_questions' => false,
            'shuffle_options' => false,
        ], $overrides));

        $exam->examQuestions()->create([
            'question_id' => $this->question->id,
            'score' => 10,
            'order_index' => 1,
        ]);

        return $exam;
    }

    public function test_after_closed_hides_answers_while_extended_attempt_is_still_active_and_reveals_after_finish(): void
    {
        $studentA = $this->createStudent('a');
        $studentB = $this->createStudent('b');
        $exam = $this->createFixedExam(['end_time' => now()->addMinute()]);

        $attemptA = app(AttemptService::class)->start($exam, $studentA);
        $attemptB = app(AttemptService::class)->start($exam, $studentB);

        // Student A submits wrong answer (triggers entry in mistake notebook once unlocked)
        $wrongOptId = $this->question->options()->where('is_correct', false)->first()->id;
        app(GradingService::class)->grade($attemptA, AttemptStatus::Submitted->value, [
            ['question_id' => $this->question->id, 'selected_option_id' => $wrongOptId],
        ]);

        // Extend time for Student B, then pass exam end_time
        Sanctum::actingAs($this->teacher);
        $this->postJson("/api/teacher/exams/{$exam->id}/attempts/{$attemptB->id}/add-time", ['minutes' => 15])
            ->assertOk();
        $exam->update(['end_time' => now()->subSecond()]);

        // While Student B is still actively taking the exam, Student A MUST NOT see answers or mistake notebook
        Sanctum::actingAs($studentA);
        $this->getJson("/api/student/attempts/{$attemptA->id}/result")
            ->assertOk()
            ->assertJsonPath('can_view_details', false)
            ->assertJsonMissingPath('questions');
        $this->getJson('/api/student/practice/mistakes')
            ->assertOk()
            ->assertJsonPath('total_mistakes', 0);

        // Once Student B submits, answers and mistake notebook unlock
        app(GradingService::class)->grade($attemptB->fresh(), AttemptStatus::Submitted->value);

        $this->getJson("/api/student/attempts/{$attemptA->id}/result")
            ->assertOk()
            ->assertJsonPath('can_view_details', true)
            ->assertJsonCount(1, 'questions');
        $this->getJson('/api/student/practice/mistakes')
            ->assertOk()
            ->assertJsonPath('total_mistakes', 1);
    }

    public function test_question_edit_mid_exam_does_not_change_active_paper_or_grading_across_attempts(): void
    {
        $student1 = $this->createStudent('1');
        $student2 = $this->createStudent('2');
        $exam = $this->createFixedExam(['status' => 'draft', 'review_mode' => 'full_review']);

        Sanctum::actingAs($this->teacher);
        $this->postJson("/api/teacher/exams/{$exam->id}/publish")->assertOk();
        $exam->refresh();

        $origOptA = $this->question->options()->where('label', 'A')->first();
        $origOptB = $this->question->options()->where('label', 'B')->first();

        // Student 1 starts BEFORE teacher edits the question bank
        Sanctum::actingAs($student1);
        $startRes1 = $this->postJson("/api/student/exams/{$exam->id}/start")->assertOk();
        $attemptId1 = $startRes1->json('attempt_id');
        $this->assertSame('Original question content', $startRes1->json('questions.0.content'));

        // Teacher edits question text AND flips the correct answer from A to B in the bank
        Sanctum::actingAs($this->teacher);
        $this->putJson("/api/teacher/questions/{$this->question->id}", [
            'category_id' => $this->category->id,
            'content' => 'Mutated bank content',
            'explanation' => 'Mutated explanation',
            'difficulty' => 'remember',
            'options' => [
                ['id' => $origOptA->id, 'label' => 'A', 'content' => 'Mutated A', 'is_correct' => false],
                ['id' => $origOptB->id, 'label' => 'B', 'content' => 'Mutated B', 'is_correct' => true],
            ],
        ])->assertOk();

        // Student 1 resumes paper: still sees original frozen text & option A
        Sanctum::actingAs($student1);
        $this->getJson("/api/student/attempts/{$attemptId1}")
            ->assertOk()
            ->assertJsonPath('questions.0.content', 'Original question content')
            ->assertJsonPath('questions.0.options.0.content', 'Option A');

        // Student 2 starts AFTER teacher edit: receives same exam-frozen snapshot!
        Sanctum::actingAs($student2);
        $startRes2 = $this->postJson("/api/student/exams/{$exam->id}/start")->assertOk();
        $attemptId2 = $startRes2->json('attempt_id');
        $this->assertSame('Original question content', $startRes2->json('questions.0.content'));

        // Both students pick original Option A: both score 10/10 and review original explanation
        Sanctum::actingAs($student1);
        $this->postJson("/api/student/attempts/{$attemptId1}/submit", [
            'answers' => [['question_id' => $this->question->id, 'selected_option_id' => $origOptA->id]],
        ])->assertOk()
            ->assertJsonPath('result.total_score', 10)
            ->assertJsonPath('result.questions.0.explanation', 'Original explanation');

        Sanctum::actingAs($student2);
        $this->postJson("/api/student/attempts/{$attemptId2}/submit", [
            'answers' => [['question_id' => $this->question->id, 'selected_option_id' => $origOptA->id]],
        ])->assertOk()
            ->assertJsonPath('result.total_score', 10)
            ->assertJsonPath('result.questions.0.content', 'Original question content');
    }

    public function test_self_declared_student_code_cannot_auto_enroll_until_admin_verifies(): void
    {
        Queue::fake();
        $classroom = Classroom::create([
            'teacher_id' => $this->teacher->id,
            'subject_id' => $this->subject->id,
            'name' => 'Verified Roster Class',
            'class_code' => 'VER101',
            'is_active' => true,
        ]);

        // Self-register with a self-declared MSSV and verify email
        $this->postJson('/api/auth/register', [
            'full_name' => 'Self Declared Student',
            'email' => 'self@audit.test',
            'role' => 'student',
            'student_code' => 'SV-CLAIM-01',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'terms_accepted' => true,
        ])->assertCreated();

        $verifyCode = Queue::pushed(SendAccountMail::class, fn ($j) => $j->purpose === AccountEmailService::VERIFY)->last()->secret;
        $this->postJson('/api/auth/email/verification/confirm', [
            'email' => 'self@audit.test',
            'code' => $verifyCode,
            'password' => 'chosen123',
            'password_confirmation' => 'chosen123',
        ])->assertNoContent();

        $selfStudent = User::where('email', 'self@audit.test')->firstOrFail();
        $this->assertFalse($selfStudent->student_code_verified);

        // Teacher tries to add by self-declared MSSV: must be rejected as unverified
        Sanctum::actingAs($this->teacher);
        $this->postJson("/api/teacher/classrooms/{$classroom->id}/add-students", [
            'identifiers' => ['SV-CLAIM-01'],
        ])->assertOk()
            ->assertJsonPath('added_count', 0)
            ->assertJsonPath('unverified_student_codes.0', 'SV-CLAIM-01');

        $this->assertDatabaseMissing('classroom_members', [
            'classroom_id' => $classroom->id,
            'student_id' => $selfStudent->id,
        ]);

        // Admin verifies MSSV, then teacher can enroll by MSSV
        Sanctum::actingAs($this->admin);
        $this->putJson("/api/admin/users/{$selfStudent->id}", [
            'full_name' => $selfStudent->full_name,
            'email' => $selfStudent->email,
            'role' => 'student',
            'student_code' => 'SV-CLAIM-01',
            'student_code_verified' => true,
            'status' => 'active',
        ])->assertOk();

        Sanctum::actingAs($this->teacher);
        $this->postJson("/api/teacher/classrooms/{$classroom->id}/add-students", [
            'identifiers' => ['SV-CLAIM-01'],
        ])->assertOk()
            ->assertJsonPath('added_count', 1)
            ->assertJsonCount(0, 'unverified_student_codes');

        $this->assertDatabaseHas('classroom_members', [
            'classroom_id' => $classroom->id,
            'student_id' => $selfStudent->id,
            'status' => 'approved',
        ]);
    }

    public function test_excel_import_without_password_sends_one_time_activation_link_instead_of_default_password(): void
    {
        Queue::fake();
        Sanctum::actingAs($this->admin);

        $csv = "ho_va_ten,email,role,mssv,password\n"
            ."Nguyễn Văn Imported,imported.nolink@audit.test,student,SV-IMP-01,\n"
            ."Trần Thị Explicit,imported.pass@audit.test,student,SV-IMP-02,customPass99\n";

        $file = UploadedFile::fake()->createWithContent('users.csv', $csv);

        $this->postJson('/api/admin/users/import', ['file' => $file])
            ->assertOk()
            ->assertJsonPath('success_count', 2)
            ->assertJsonPath('activation_links_sent', 1);

        $noPassUser = User::where('email', 'imported.nolink@audit.test')->firstOrFail();
        $this->assertTrue($noPassUser->student_code_verified);
        $this->assertFalse(Hash::check('123456', $noPassUser->password));

        // Default '123456' cannot log in
        $this->postJson('/api/auth/login', [
            'email' => 'imported.nolink@audit.test',
            'password' => '123456',
        ])->assertUnprocessable();

        // Explicit password user can log in immediately
        $this->postJson('/api/auth/login', [
            'email' => 'imported.pass@audit.test',
            'password' => 'customPass99',
        ])->assertOk();

        // Queued activation link sets password once and verifies email
        $activateJob = Queue::pushed(SendAccountMail::class, fn ($j) => $j->purpose === SendAccountMail::ACTIVATE)->last();
        $this->assertNotNull($activateJob);

        $resetPayload = [
            'email' => 'imported.nolink@audit.test',
            'token' => $activateJob->secret,
            'password' => 'activatedPass123',
            'password_confirmation' => 'activatedPass123',
        ];
        $this->postJson('/api/auth/reset-password', $resetPayload)->assertOk();
        $this->postJson('/api/auth/reset-password', $resetPayload)->assertUnprocessable();

        $this->postJson('/api/auth/login', [
            'email' => 'imported.nolink@audit.test',
            'password' => 'activatedPass123',
        ])->assertOk();
    }

    public function test_stale_sync_version_cannot_overwrite_newer_server_answer_and_returns_conflict(): void
    {
        $student = $this->createStudent('sync');
        $exam = $this->createFixedExam();
        $optA = $this->question->options()->where('label', 'A')->first();
        $optB = $this->question->options()->where('label', 'B')->first();

        Sanctum::actingAs($student);
        $startRes = $this->postJson("/api/student/exams/{$exam->id}/start")->assertOk();
        $attemptId = $startRes->json('attempt_id');
        $this->assertSame(0, $startRes->json('questions.0.sync_version'));

        // New device syncs Option A (version 0 -> 1)
        $this->putJson("/api/student/attempts/{$attemptId}/sync-answers", [
            'answers' => [[
                'question_id' => $this->question->id,
                'selected_option_id' => $optA->id,
                'is_flagged' => false,
                'base_version' => 0,
            ]],
        ])->assertOk()
            ->assertJsonPath("versions.{$this->question->id}", 1)
            ->assertJsonCount(0, 'conflicts');

        // Stale device replays old Option B with base_version=0 -> must NOT overwrite Option A
        $this->putJson("/api/student/attempts/{$attemptId}/sync-answers", [
            'answers' => [[
                'question_id' => $this->question->id,
                'selected_option_id' => $optB->id,
                'is_flagged' => true,
                'base_version' => 0,
            ]],
        ])->assertOk()
            ->assertJsonPath('conflicts.0.question_id', $this->question->id)
            ->assertJsonPath('conflicts.0.selected_option_id', $optA->id)
            ->assertJsonPath('conflicts.0.sync_version', 1);

        $submission = [
            'answers' => [[
                'question_id' => $this->question->id,
                'selected_option_id' => $optB->id,
                'is_flagged' => true,
                'base_version' => 0,
            ]],
        ];
        $this->postJson("/api/student/attempts/{$attemptId}/submit", $submission)
            ->assertConflict()
            ->assertJsonPath('conflicts.0.selected_option_id', $optA->id);
        $this->assertSame(AttemptStatus::InProgress, ExamAttempt::findOrFail($attemptId)->status);

        $submission['answers'][0]['base_version'] = 1;
        $this->postJson("/api/student/attempts/{$attemptId}/submit", $submission)->assertOk();
        $this->assertSame($optB->id, ExamAttempt::findOrFail($attemptId)->answers()->firstOrFail()->selected_option_id);
    }

    public function test_published_option_can_be_selected_after_removal_from_question_bank(): void
    {
        $student = $this->createStudent('frozen');
        $exam = $this->createFixedExam(['status' => 'draft', 'review_mode' => 'full_review']);
        $frozenOption = $this->question->options()->where('label', 'A')->firstOrFail();
        $this->question->options()->create([
            'label' => 'C', 'content' => 'Option C', 'is_correct' => false, 'sort_order' => 3,
        ]);

        Sanctum::actingAs($this->teacher);
        $this->postJson("/api/teacher/exams/{$exam->id}/publish")->assertOk();
        $remainingOptions = $this->question->options()->whereKeyNot($frozenOption->id)->get()->values();
        $this->putJson("/api/teacher/questions/{$this->question->id}", [
            'category_id' => $this->category->id,
            'content' => 'Updated question',
            'difficulty' => 'remember',
            'options' => $remainingOptions->map(fn ($option, $index) => [
                'id' => $option->id,
                'label' => $option->label,
                'content' => $option->content,
                'is_correct' => $index === 0,
            ])->all(),
        ])->assertOk();
        $this->assertModelMissing($frozenOption);

        Sanctum::actingAs($student);
        $attempt = app(AttemptService::class)->start($exam->refresh(), $student);
        $payload = [
            'answers' => [['question_id' => $this->question->id, 'selected_option_id' => $frozenOption->id, 'base_version' => 0]],
        ];
        $this->putJson("/api/student/attempts/{$attempt->id}/sync-answers", $payload)->assertOk();
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $payload)->assertOk()
            ->assertJsonPath('result.total_score', 10);

        $attempt->delete();
    }

    public function test_teacher_cannot_extend_a_finished_exam_while_an_expired_attempt_awaits_grading(): void
    {
        $this->freezeTime();
        $student = $this->createStudent('late-extension');
        $exam = $this->createFixedExam();
        $attempt = app(AttemptService::class)->start($exam, $student);
        $exam->update(['end_time' => now()->subMinutes(2)]);
        $attempt->update(['expires_at' => now()->subMinute()]);

        Sanctum::actingAs($this->teacher);
        $this->postJson("/api/teacher/exams/{$exam->id}/attempts/{$attempt->id}/add-time", [
            'minutes' => 15,
        ])->assertUnprocessable();
        $this->assertFalse($attempt->fresh()->is_time_extended);
        $this->putJson("/api/teacher/exams/{$exam->id}", [
            'title' => $exam->title,
            'end_time' => now()->addMinutes(15)->toISOString(),
            'review_mode' => 'after_closed',
        ])->assertUnprocessable()->assertJsonValidationErrors('end_time');
        $this->postJson("/api/teacher/exams/{$exam->id}/publish")->assertUnprocessable();
    }

    public function test_upgrade_preserves_legacy_attempts_without_trusting_unverified_student_codes(): void
    {
        Queue::fake();
        $this->freezeTime();
        $student = $this->createStudent('legacy', ['student_code' => 'LEGACY-SELF']);
        $pending = $this->createStudent('legacy-pending');
        $pending->forceFill(['email_verification_required' => true])->save();
        app(AccountEmailService::class)->issue($pending, AccountEmailService::VERIFY, $pending->email);

        $registrationMigration = require database_path('migrations/2026_12_02_000003_add_student_code_verified_and_pending_registration_columns.php');
        $registrationMigration->down();
        $registrationMigration->up();
        $this->assertFalse($student->fresh()->student_code_verified);
        $this->assertNotNull($pending->fresh()->pending_registration_expires_at);
        $this->travel(31)->minutes();

        $managed = $this->createStudent('legacy-managed');
        $managed->forceFill([
            'email_verification_required' => true,
            'pending_registration_expires_at' => now()->subMinute(),
        ])->save();
        Sanctum::actingAs($this->admin);
        $this->putJson("/api/admin/users/{$managed->id}", [
            'full_name' => $managed->full_name,
            'email' => $managed->email,
            'role' => 'student',
            'status' => 'active',
        ])->assertOk();
        $this->assertNull($managed->fresh()->pending_registration_expires_at);

        $this->assertSame(1, app(AccountEmailService::class)->pruneExpiredPendingRegistrations());
        $this->assertModelMissing($pending);
        $this->assertModelExists($student);

        $exam = $this->createFixedExam();
        $attempt = app(AttemptService::class)->start($exam, $student);
        $answer = $attempt->answers()->firstOrFail();
        $originalOrder = $answer->options_order;
        $attempt->answers()->update(['question_snapshot' => null]);
        $exam->questionSnapshots()->delete();

        $snapshotMigration = require database_path('migrations/2026_12_02_000004_preserve_frozen_attempt_answers.php');
        $snapshotMigration->down();
        $snapshotMigration->up();
        $answer->refresh();
        $this->assertSame('Original question content', $answer->question_snapshot['content']);
        $this->assertSame($originalOrder, $answer->options_order);
        $this->assertSame(1, $exam->questionSnapshots()->count());
    }

    public function test_result_endpoint_respects_grace_period_and_does_not_auto_submit_early(): void
    {
        $this->freezeTime();
        SystemSetting::setMany(['grace_period_seconds' => 30]);

        $student = $this->createStudent('grace');
        $exam = $this->createFixedExam(['review_mode' => 'full_review']);
        $optA = $this->question->options()->where('label', 'A')->first();

        Sanctum::actingAs($student);
        $attempt = app(AttemptService::class)->start($exam, $student);
        $attempt->update(['expires_at' => now()->subSeconds(10)]);

        // Still within 30s grace period: /result must NOT auto-submit early
        $this->getJson("/api/student/attempts/{$attempt->id}/result")
            ->assertUnprocessable();
        $this->assertSame(AttemptStatus::InProgress, $attempt->fresh()->status);

        // Student can still submit final answer during the grace period
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", [
            'answers' => [['question_id' => $this->question->id, 'selected_option_id' => $optA->id]],
        ])->assertOk()
            ->assertJsonPath('result.status', 'submitted')
            ->assertJsonPath('result.total_score', 10);
    }

    public function test_pending_registration_expires_and_allows_email_owner_takeover(): void
    {
        Queue::fake();

        // 1. Someone creates an unverified pending registration claiming email + MSSV
        $this->postJson('/api/auth/register', [
            'full_name' => 'Attacker Pending',
            'email' => 'owner@audit.test',
            'role' => 'student',
            'student_code' => 'SV-HOLD-01',
            'password' => 'attacker123',
            'password_confirmation' => 'attacker123',
            'terms_accepted' => true,
        ])->assertCreated();

        $code = Queue::pushed(SendAccountMail::class, fn ($j) => $j->purpose === AccountEmailService::VERIFY)->last()->secret;

        // 2. While pending and unexpired, re-register returns PENDING_REGISTRATION_EXISTS
        $this->postJson('/api/auth/register', [
            'full_name' => 'True Owner',
            'email' => 'owner@audit.test',
            'role' => 'student',
            'password' => 'ownerpass123',
            'password_confirmation' => 'ownerpass123',
            'terms_accepted' => true,
        ])->assertUnprocessable()
            ->assertJsonPath('code', 'PENDING_REGISTRATION_EXISTS')
            ->assertJsonValidationErrors(['email']);

        // 3. True email owner verifies with code AND takes over password + full_name
        $this->postJson('/api/auth/email/verification/confirm', [
            'email' => 'owner@audit.test',
            'code' => $code,
            'full_name' => 'True Owner',
            'role' => 'student',
            'student_code' => '',
            'password' => 'ownerpass123',
            'password_confirmation' => 'ownerpass123',
        ])->assertNoContent();

        // Attacker password fails, owner password logs in with updated profile
        $this->postJson('/api/auth/login', ['email' => 'owner@audit.test', 'password' => 'attacker123'])
            ->assertUnprocessable();
        $this->postJson('/api/auth/login', ['email' => 'owner@audit.test', 'password' => 'ownerpass123'])
            ->assertOk()
            ->assertJsonPath('user.full_name', 'True Owner')
            ->assertJsonPath('user.student_code', null);

        // 4. Separate expired pending registration frees both email and MSSV after TTL
        $this->postJson('/api/auth/register', [
            'full_name' => 'Abandoned User',
            'email' => 'abandoned@audit.test',
            'role' => 'student',
            'student_code' => 'SV-EXPIRED-99',
            'password' => 'abandon123',
            'password_confirmation' => 'abandon123',
            'terms_accepted' => true,
        ])->assertCreated();

        $this->travel(AccountEmailService::PENDING_REGISTRATION_TTL_MINUTES + 1)->minutes();

        // New registration can immediately reuse both abandoned email and MSSV
        $this->postJson('/api/auth/register', [
            'full_name' => 'Fresh User',
            'email' => 'abandoned@audit.test',
            'role' => 'student',
            'student_code' => 'SV-EXPIRED-99',
            'password' => 'freshpass123',
            'password_confirmation' => 'freshpass123',
            'terms_accepted' => true,
        ])->assertCreated();

        $this->assertDatabaseHas('users', [
            'email' => 'abandoned@audit.test',
            'full_name' => 'Fresh User',
            'student_code' => 'SV-EXPIRED-99',
        ]);
    }

    public function test_exam_report_attempts_supports_pagination_beyond_first_20_attempts(): void
    {
        $exam = $this->createFixedExam();
        for ($i = 1; $i <= 25; $i++) {
            $student = $this->createStudent("p{$i}");
            ExamAttempt::create([
                'exam_id' => $exam->id,
                'student_id' => $student->id,
                'attempt_number' => 1,
                'started_at' => now()->subMinutes(40),
                'expires_at' => now()->subMinutes(10),
                'submitted_at' => now()->subMinutes(10),
                'total_questions' => 1,
                'correct_count' => 1,
                'total_score' => round(($i % 10) + 0.5, 2),
                'status' => AttemptStatus::Submitted,
            ]);
        }

        Sanctum::actingAs($this->teacher);

        $page1 = $this->getJson("/api/teacher/exams/{$exam->id}/attempts?page=1&per_page=20")
            ->assertOk()
            ->assertJsonPath('total', 25)
            ->assertJsonPath('current_page', 1)
            ->assertJsonPath('last_page', 2);
        $this->assertCount(20, $page1->json('data'));

        $page2 = $this->getJson("/api/teacher/exams/{$exam->id}/attempts?page=2&per_page=20")
            ->assertOk()
            ->assertJsonPath('total', 25)
            ->assertJsonPath('current_page', 2);
        $this->assertCount(5, $page2->json('data'));

        // Search filter locates a specific student beyond the first 20
        $this->getJson("/api/teacher/exams/{$exam->id}/attempts?search=studentp25@audit.test")
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.student.email', 'studentp25@audit.test');
    }

    public function test_excel_exports_prevent_formula_injection_for_user_controlled_fields(): void
    {
        $classroom = Classroom::create([
            'teacher_id' => $this->teacher->id,
            'subject_id' => $this->subject->id,
            'name' => 'Lớp Excel Safe',
            'class_code' => 'XLS001',
            'is_active' => true,
        ]);

        $student = $this->createStudent('formula', [
            'full_name' => '=HYPERLINK("http://evil.example","Click")',
            'student_code' => '+CMD|calc',
        ]);
        $classroom->members()->create([
            'student_id' => $student->id,
            'status' => 'approved',
            'joined_at' => now(),
        ]);

        $exam = $this->createFixedExam();
        $exam->classrooms()->attach($classroom->id);
        ExamAttempt::create([
            'exam_id' => $exam->id,
            'student_id' => $student->id,
            'attempt_number' => 1,
            'started_at' => now()->subMinutes(20),
            'expires_at' => now()->subMinutes(10),
            'submitted_at' => now()->subMinutes(10),
            'total_questions' => 1,
            'correct_count' => 1,
            'total_score' => 10.0,
            'status' => AttemptStatus::Submitted,
        ]);

        foreach ([
            new ExamScoresExport($exam),
            new ClassroomGradebookExport(app(GradebookService::class)->build($classroom)),
        ] as $export) {
            $tmp = tempnam(sys_get_temp_dir(), 'xlsx_safe_');
            try {
                file_put_contents($tmp, Excel::raw($export, \Maatwebsite\Excel\Excel::XLSX));
                $sheet = IOFactory::load($tmp)->getActiveSheet();
                $this->assertSame(DataType::TYPE_STRING, $sheet->getCell('B2')->getDataType());
                $this->assertSame('+CMD|calc', $sheet->getCell('B2')->getValue());
                $this->assertSame(DataType::TYPE_STRING, $sheet->getCell('C2')->getDataType());
                $this->assertSame('=HYPERLINK("http://evil.example","Click")', $sheet->getCell('C2')->getValue());
            } finally {
                if (file_exists($tmp)) {
                    unlink($tmp);
                }
            }
        }
    }

    public function test_report_question_updates_existing_feedback_and_assign_teacher_transfers_exclusive_exams(): void
    {
        $student = $this->createStudent('fb');
        $otherTeacher = User::create([
            'full_name' => 'New Teacher',
            'email' => 'newteacher@audit.test',
            'password' => 'password',
            'role' => 'teacher',
            'status' => 'active',
        ]);

        $classroom = Classroom::create([
            'teacher_id' => $this->teacher->id,
            'subject_id' => $this->subject->id,
            'name' => 'Lớp Chuyển Giao',
            'class_code' => 'XFER01',
            'is_active' => true,
        ]);
        $classroom->members()->create([
            'student_id' => $student->id,
            'status' => 'approved',
            'joined_at' => now(),
        ]);

        $exam = $this->createFixedExam();
        $exam->classrooms()->attach($classroom->id);

        $attempt = app(AttemptService::class)->start($exam, $student);
        Sanctum::actingAs($student);

        $this->postJson("/api/student/attempts/{$attempt->id}/report-question", [
            'question_id' => $this->question->id,
            'content' => 'Báo lỗi lần 1',
        ])->assertCreated();

        $this->postJson("/api/student/attempts/{$attempt->id}/report-question", [
            'question_id' => $this->question->id,
            'content' => 'Báo lỗi lần 2 đã sửa nội dung',
        ])->assertCreated();

        $this->assertSame(1, QuestionFeedback::where('attempt_id', $attempt->id)->where('question_id', $this->question->id)->count());
        $this->assertDatabaseHas('question_feedbacks', [
            'attempt_id' => $attempt->id,
            'question_id' => $this->question->id,
            'content' => 'Báo lỗi lần 2 đã sửa nội dung',
        ]);

        // Admin reassigns classroom to new teacher -> exclusive exam transfers so new teacher can view report
        Sanctum::actingAs($this->admin);
        $this->postJson("/api/admin/system/classrooms/{$classroom->id}/assign-teacher", [
            'teacher_id' => $otherTeacher->id,
        ])->assertOk();

        $this->assertSame($otherTeacher->id, $exam->fresh()->teacher_id);

        Sanctum::actingAs($otherTeacher);
        $this->getJson("/api/teacher/exams/{$exam->id}/report/overview")->assertOk();
    }
}
