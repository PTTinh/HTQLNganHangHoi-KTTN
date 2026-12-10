<?php

namespace Tests\Feature;

use App\Enums\AttemptStatus;
use App\Models\Classroom;
use App\Models\Exam;
use App\Models\ExamQuestion;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\Subject;
use App\Models\User;
use App\Services\GradingService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ExamReliabilityTest extends TestCase
{
    use DatabaseMigrations;

    private User $teacher;

    private User $student;

    private Exam $exam;

    private Question $question;

    private string $device;

    protected function setUp(): void
    {
        parent::setUp(); // TestCase checks the resolved database BEFORE any migration.
        $this->teacher = User::factory()->create(['role' => 'teacher']);
        $this->student = User::factory()->create(['role' => 'student']);
        $subject = Subject::create(['code' => 'LOAD', 'name' => 'Load test']);
        $category = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $this->teacher->id, 'name' => 'Chapter']);
        $this->question = Question::create(['category_id' => $category->id, 'created_by' => $this->teacher->id, 'content' => 'Secret paper', 'explanation' => 'Secret solution', 'difficulty' => 'remember']);
        $this->question->options()->createMany([
            ['label' => 'A', 'content' => 'A', 'is_correct' => true, 'sort_order' => 1],
            ['label' => 'B', 'content' => 'B', 'is_correct' => false, 'sort_order' => 2],
        ]);
        $this->exam = Exam::create(['teacher_id' => $this->teacher->id, 'subject_id' => $subject->id, 'exam_code' => 'RELTEST', 'title' => 'Reliability', 'exam_type' => 'fixed', 'duration_minutes' => 30, 'start_time' => now()->subMinute(), 'end_time' => now()->addHour(), 'status' => 'published', 'review_mode' => 'no_review', 'max_cheat_warnings' => 1, 'single_writer' => true, 'violation_policy' => 'proctor_review']);
        ExamQuestion::create(['exam_id' => $this->exam->id, 'question_id' => $this->question->id, 'order_index' => 1, 'score' => 10]);
        $this->device = (string) Str::uuid();
        Sanctum::actingAs($this->student);
    }

    private function start(): int
    {
        return $this->postJson("/api/student/exams/{$this->exam->id}/start", ['write_session_id' => $this->device])->assertOk()->json('attempt_id');
    }

    private function answer(int $version = 0, ?int $option = null): array
    {
        return ['write_session_id' => $this->device, 'answers' => [['question_id' => $this->question->id, 'selected_option_id' => $option ?? $this->question->options->first()->id, 'is_flagged' => false, 'base_version' => $version]]];
    }

    public function test_heartbeat_is_light_and_only_sends_answer_state_when_revision_changes(): void
    {
        $id = $this->start();
        $this->assertSame($id, $this->start());
        $this->postJson("/api/student/attempts/$id/heartbeat", ['write_session_id' => $this->device, 'answers_revision' => 0])
            ->assertOk()->assertJsonMissingPath('questions')->assertJsonMissingPath('answers');
        $queries = [];
        DB::listen(function ($query) use (&$queries) {
            $queries[] = $query->sql;
        });
        $this->putJson("/api/student/attempts/$id/sync-answers", $this->answer())->assertOk()->assertJsonPath('answers_revision', 1)->assertJsonPath('versions.'.$this->question->id, 1)->assertJsonStructure(['saved_at']);
        $this->assertTrue(collect($queries)->contains(fn ($sql) => str_contains($sql, 'question_id` in')));
        $state = $this->postJson("/api/student/attempts/$id/heartbeat", ['write_session_id' => $this->device, 'answers_revision' => 0])->assertOk();
        $state->assertJsonCount(1, 'answers')->assertJsonMissingPath('questions')->assertJsonMissingPath('answers.0.is_correct')->assertJsonMissingPath('answers.0.question_snapshot');
        $this->assertStringNotContainsString('Secret', $state->getContent());
    }

    public function test_stale_save_and_submit_require_reconciliation_and_duplicate_submission_is_idempotent(): void
    {
        $id = $this->start();
        $this->putJson("/api/student/attempts/$id/sync-answers", $this->answer())->assertOk();
        $stale = $this->answer(0, $this->question->options->last()->id);
        $this->putJson("/api/student/attempts/$id/sync-answers", $stale)->assertOk()->assertJsonCount(1, 'conflicts');
        $this->postJson("/api/student/attempts/$id/submit", $stale)->assertConflict();
        $this->postJson("/api/student/attempts/$id/submit", $this->answer(1))->assertOk()->assertJsonPath('result.can_view_score', false);
        $first = $this->exam->attempts()->first();
        $this->postJson("/api/student/attempts/$id/submit", $this->answer(1))->assertOk()->assertJsonMissingPath('total_score');
        $this->assertSame($first->submitted_at->toISOString(), $first->fresh()->submitted_at->toISOString());
        $this->assertSame(1, $first->proctorEvents()->where('type', 'submitted')->count());
    }

    public function test_new_policy_deduplicates_events_and_requires_proctor_decision_with_reason(): void
    {
        $id = $this->start();
        $event = ['write_session_id' => $this->device, 'event_id' => (string) Str::uuid(), 'client_detected_at' => now()->subMinutes(2)->startOfSecond()->toISOString(), 'violation_type' => 'tab_switch'];
        $this->postJson("/api/student/attempts/$id/cheat-log", $event)->assertOk()->assertJsonPath('needs_review', true)->assertJsonPath('force_submitted', false);
        $this->postJson("/api/student/attempts/$id/cheat-log", $event)->assertOk()->assertJsonPath('duplicate', true)->assertJsonPath('violation_count', 1);
        $this->assertSame($event['client_detected_at'], $this->exam->attempts()->first()->cheatLogs()->first()->client_detected_at->toISOString());
        $this->postJson("/api/student/attempts/$id/explanation", ['details' => 'Mất mạng phòng máy'])->assertOk();
        Sanctum::actingAs(User::factory()->create(['role' => 'teacher']));
        $this->postJson("/api/teacher/exams/{$this->exam->id}/attempts/$id/proctor-decision", ['action' => 'collect', 'reason' => 'Test'])->assertForbidden();
        Sanctum::actingAs($this->teacher);
        $monitor = $this->getJson("/api/teacher/exams/{$this->exam->id}/monitor?version=2")->assertOk();
        $this->assertStringContainsString('T', $monitor->json('attempts.0.latest_warning_at'));
        $this->postJson("/api/teacher/exams/{$this->exam->id}/attempts/$id/proctor-decision", ['action' => 'continue'])->assertUnprocessable();
        $this->postJson("/api/teacher/exams/{$this->exam->id}/attempts/$id/proctor-decision", ['action' => 'continue', 'reason' => 'Đã kiểm tra'])->assertOk();
        $this->assertNull($this->exam->attempts()->first()->needs_review_at);
        $this->postJson("/api/teacher/exams/{$this->exam->id}/attempts/$id/proctor-decision", ['action' => 'collect', 'reason' => 'Giám thị xác minh'])->assertOk();
        $this->assertSame(AttemptStatus::Violated, $this->exam->attempts()->first()->status);
    }

    public function test_transfer_requires_teacher_approval_and_revokes_old_device(): void
    {
        $id = $this->start();
        $new = (string) Str::uuid();
        $this->postJson("/api/student/exams/{$this->exam->id}/start", ['write_session_id' => $new])->assertConflict()->assertJsonPath('code', 'WRITE_SESSION_CONFLICT');
        $this->postJson("/api/student/attempts/$id/request-transfer", ['write_session_id' => $new])->assertOk();
        Sanctum::actingAs($this->teacher);
        $this->getJson("/api/teacher/exams/{$this->exam->id}/monitor?version=2")->assertOk()->assertJsonPath('attempts.0.transfer_requested', true);
        $this->postJson("/api/teacher/exams/{$this->exam->id}/attempts/$id/proctor-decision", ['action' => 'approve_transfer', 'reason' => 'Máy cũ hỏng'])->assertOk();
        Sanctum::actingAs($this->student);
        $this->putJson("/api/student/attempts/$id/sync-answers", $this->answer())->assertConflict();
        $this->postJson("/api/student/attempts/$id/submit", $this->answer())->assertConflict();
        $this->device = $new;
        $this->assertSame($id, $this->start());
        $this->putJson("/api/student/attempts/$id/sync-answers", $this->answer())->assertOk();
    }

    public function test_close_freezes_writes_and_scheduler_grades_closed_exam_in_separate_attempt_transactions(): void
    {
        $id = $this->start();
        $this->putJson("/api/student/attempts/$id/sync-answers", $this->answer())->assertOk();
        $attempt = $this->exam->attempts()->first();
        $attempt->update(['is_time_extended' => true, 'expires_at' => now()->addHours(2)]);
        app(GradingService::class)->closeExam($this->exam);
        $this->assertNotNull($this->exam->closed_at);
        $this->assertTrue($attempt->fresh()->isInProgress());
        $this->putJson("/api/student/attempts/$id/sync-answers", $this->answer(1, $this->question->options->last()->id))->assertUnprocessable();
        $this->artisan('attempts:auto-submit')->assertSuccessful();
        $attempt->refresh();
        $this->assertSame(AttemptStatus::AutoSubmitted, $attempt->status);
        $this->assertSame(10.0, $attempt->total_score);
        $this->artisan('attempts:auto-submit')->assertSuccessful();
        $this->assertSame(1, $attempt->proctorEvents()->count());
    }

    public function test_suspension_preserves_earned_score_and_receipt_even_after_retake(): void
    {
        $id = $this->start();
        $this->putJson("/api/student/attempts/$id/sync-answers", $this->answer())->assertOk();
        foreach (['window_blur', 'viewport_reduced', 'exit_fullscreen'] as $type) {
            $event = ['write_session_id' => $this->device, 'event_id' => (string) Str::uuid(), 'violation_type' => $type];
            $this->postJson("/api/student/attempts/$id/cheat-log", $event)->assertOk()
                ->assertJsonPath('violation_count', $type === 'exit_fullscreen' ? 1 : 0);
        }
        $base = "/api/teacher/exams/{$this->exam->id}/attempts/$id";
        Sanctum::actingAs($this->teacher);
        $request = ['action' => 'suspended', 'reason' => 'Đã đối chiếu tại phòng', 'request_id' => (string) Str::uuid()];
        $this->postJson("$base/proctor-decision", $request)->assertOk();
        $this->postJson("$base/proctor-decision", $request)->assertOk();
        $attempt = $this->exam->attempts()->findOrFail($id);
        $this->assertEquals(10, $attempt->total_score);
        $this->assertSame(1, $attempt->proctorEvents()->where('type', 'suspended')->count());
        Sanctum::actingAs($this->student);
        $this->getJson("/api/student/attempts/$id/result")->assertOk()->assertJsonPath('status', 'violated')
            ->assertJsonPath('intervention.action', 'suspended')->assertJsonPath('intervention.reason', $request['reason'])
            ->assertJsonMissingPath('total_score')->assertJsonMissingPath('questions')
            ->assertJsonCount(3, 'violation_events')->assertJsonPath('violation_events.1.counted', false);
        Sanctum::actingAs($this->teacher);
        $this->deleteJson("$base/reset")->assertOk();
        Sanctum::actingAs($this->student);
        $this->getJson("/api/student/attempts/$id/result")->assertOk()->assertJsonPath('status', 'cancelled')
            ->assertJsonPath('intervention.action', 'suspended')->assertJsonPath('can_take', true);
        $this->getJson('/api/student/exams')->assertOk()->assertJsonPath('0.attempts_history.0.id', $id)
            ->assertJsonPath('0.my_attempts_count', 0);
        $this->putJson("/api/student/attempts/$id/sync-answers", $this->answer())->assertConflict();
        $this->assertNotEquals($id, $this->start());
        $this->getJson("/api/student/attempts/$id/result")->assertOk()->assertJsonPath('can_resume', true)->assertJsonPath('can_take', false);
        Sanctum::actingAs(User::factory()->create(['role' => 'student']));
        $this->getJson("/api/student/attempts/$id/result")->assertForbidden();
        $this->getJson('/api/student/exams')->assertOk()->assertJsonCount(0);
    }

    public function test_reminder_acknowledgement_and_collection_are_private_and_idempotent(): void
    {
        $id = $this->start();
        $url = "/api/teacher/exams/{$this->exam->id}/attempts/$id/proctor-decision";
        $studentUrl = "/api/student/attempts/$id";
        $device = ['write_session_id' => $this->device];
        Sanctum::actingAs($this->teacher);
        $note = ['action' => 'reminder', 'reason' => 'Kiểm tra kết nối', 'request_id' => (string) Str::uuid()];
        $this->postJson($url, $note)->assertOk();
        $this->postJson($url, $note)->assertOk();
        $this->postJson($url, array_replace($note, ['reason' => 'Nội dung khác']))->assertConflict();
        Sanctum::actingAs($this->student);
        $beat = $this->postJson("$studentUrl/heartbeat", $device)->assertOk()->assertJsonCount(1, 'notices')
            ->assertJsonPath('notices.0.public_message', $note['reason'])->assertJsonPath('status', 'in_progress');
        $ack = "$studentUrl/notices/".$beat->json('notices.0.id').'/read';
        Sanctum::actingAs(User::factory()->create(['role' => 'student']));
        $this->postJson($ack, $device)->assertForbidden();
        Sanctum::actingAs($this->student);
        $when = $this->postJson($ack, $device)->assertOk()->json('read_at');
        $this->postJson($ack, $device)->assertOk()->assertJsonPath('read_at', $when);
        $this->postJson("$studentUrl/heartbeat", $device)->assertOk()->assertJsonCount(0, 'notices');
        Sanctum::actingAs($this->teacher);
        $this->getJson("/api/teacher/exams/{$this->exam->id}/monitor?version=2")->assertOk()->assertJsonPath('events.0.read_at', $when);
        $this->postJson($url, ['action' => 'collected', 'reason' => ''])->assertUnprocessable();
        $this->postJson($url, ['action' => 'collected', 'reason' => 'Kết thúc tại phòng'])->assertOk();
        Sanctum::actingAs($this->student);
        $this->postJson("$studentUrl/submit", $this->answer())->assertOk()->assertJsonPath('accepted_final_answers', false);
        $this->getJson("$studentUrl/result")->assertOk()->assertJsonPath('status', 'submitted')->assertJsonPath('intervention.action', 'collected');
    }

    public function test_manual_submission_wins_over_late_intervention_and_legacy_notes_stay_private(): void
    {
        $id = $this->start();
        $studentUrl = "/api/student/attempts/$id";
        $this->postJson("$studentUrl/submit", $this->answer())->assertOk()->assertJsonPath('accepted_final_answers', true);
        Sanctum::actingAs($this->teacher);
        $this->postJson("/api/teacher/exams/{$this->exam->id}/attempts/$id/force-submit", ['reason' => 'Đến sau'])->assertUnprocessable();
        Sanctum::actingAs($this->student);
        $this->getJson("$studentUrl/result")->assertOk()->assertJsonPath('intervention', null);
        $attempt = $this->exam->attempts()->firstOrFail();
        $attempt->proctorEvents()->create(['actor_id' => $this->teacher->id, 'type' => 'force_submit', 'details' => 'Private internal note']);
        $response = $this->getJson("$studentUrl/result")->assertOk()->assertJsonPath('intervention.action', 'collected')->assertJsonPath('intervention.reason', null);
        $this->assertStringNotContainsString('Private internal note', $response->getContent());
    }

    public function test_cancelled_active_attempt_keeps_code_history_without_granting_class_access(): void
    {
        $rules = "/api/student/exams/{$this->exam->id}/rules";
        $this->getJson($rules)->assertOk()->assertExactJson(['title' => $this->exam->title, 'violation_policy' => 'proctor_review', 'max_cheat_warnings' => 1]);
        $this->assertSame(0, $this->exam->attempts()->count());
        $id = $this->start();
        Sanctum::actingAs($this->teacher);
        $base = "/api/teacher/exams/{$this->exam->id}/attempts/$id";
        $time = ['minutes' => 6, 'request_id' => (string) Str::uuid()];
        $initialEnd = $this->exam->attempts()->find($id)->expires_at;
        $this->postJson("$base/add-time", $time)->assertOk();
        $this->postJson("$base/add-time", $time)->assertOk();
        $this->assertTrue($initialEnd->addMinutes(6)->eq($this->exam->attempts()->find($id)->expires_at));
        $this->deleteJson("$base/reset")->assertOk();
        $this->deleteJson("$base/reset")->assertOk();
        $this->assertEquals(1, $this->exam->attempts()->find($id)->proctorEvents()->where('type', 'cancelled')->count());
        $class = Classroom::create(['teacher_id' => $this->teacher->id, 'subject_id' => $this->exam->subject_id, 'name' => 'Nhóm khác', 'class_code' => 'OTHERCLASS']);
        $this->exam->classrooms()->attach($class);
        Sanctum::actingAs($this->student);
        $this->getJson($rules)->assertForbidden();
        $this->getJson('/api/student/exams')->assertOk()->assertJsonPath('0.attempts_history.0.status', 'cancelled')->assertJsonPath('0.can_take', false);
        $this->getJson("/api/student/attempts/$id/result")->assertOk()->assertJsonPath('can_take', false)->assertJsonMissingPath('questions');
        $this->postJson("/api/student/attempts/$id/submit", $this->answer())->assertConflict();
        $this->postJson("/api/student/attempts/$id/heartbeat", ['write_session_id' => $this->device])->assertConflict();
    }

    public function test_gradebook_sorts_by_submission_or_cancellation_before_pagination(): void
    {
        $now = now()->startOfSecond();
        $create = fn (array $fields = []) => $this->exam->attempts()->create([
            'student_id' => $this->student->id,
            'started_at' => $now->copy()->subHour(),
            'expires_at' => $now->copy()->addHour(),
            'total_questions' => 1,
            ...$fields,
        ]);

        $submitted = $create(['status' => 'submitted', 'submitted_at' => $now->copy()->subMinutes(20), 'total_score' => 10]);
        $cancelled = $create([
            'status' => 'submitted', 'submitted_at' => $now->copy()->subMinutes(30),
            'cancelled_at' => $now->copy()->subMinute(), 'total_score' => 2,
        ]);
        $active = $create();

        Sanctum::actingAs($this->teacher);
        $url = "/api/teacher/exams/{$this->exam->id}/attempts";
        $this->getJson($url)->assertOk()->assertJsonPath('data.0.id', $submitted->id);
        $this->getJson("$url?sort=ended_at_desc&per_page=1")->assertOk()
            ->assertJsonPath('total', 3)->assertJsonPath('data.0.id', $cancelled->id);
        $this->getJson("$url?sort=ended_at_desc&per_page=1&page=2")->assertOk()->assertJsonPath('data.0.id', $submitted->id);
        $this->getJson("$url?sort=ended_at_asc")->assertOk()
            ->assertJsonPath('data.0.id', $submitted->id)->assertJsonPath('data.2.id', $active->id);
        $this->getJson("$url?sort=ended_at_desc&status=cancelled")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $cancelled->id);
        $this->getJson("$url?sort=unsupported")->assertUnprocessable();
    }

    public function test_monitor_marks_45_second_silence_and_retains_submission_events_and_unique_students(): void
    {
        $id = $this->start();
        $this->exam->attempts()->first()->update(['last_seen_at' => now()->subSeconds(46)]);
        Sanctum::actingAs($this->teacher);
        $this->getJson("/api/teacher/exams/{$this->exam->id}/monitor?version=2")->assertOk()->assertJsonPath('attempts.0.connection_stale', true);
        Sanctum::actingAs($this->student);
        $this->postJson("/api/student/attempts/$id/submit", $this->answer())->assertOk();
        $this->exam->update(['max_attempts' => 2]);
        $second = $this->start();
        $this->postJson("/api/student/attempts/$second/submit", $this->answer())->assertOk();
        Sanctum::actingAs($this->teacher);
        $this->getJson("/api/teacher/exams/{$this->exam->id}/monitor?version=2")->assertOk()->assertJsonCount(0, 'attempts')->assertJsonPath('completed_students_count', 1)->assertJsonPath('completed_attempts_count', 2)->assertJsonCount(2, 'events');
    }

    public function test_login_handles_96_accounts_from_same_ip_while_failed_account_is_limited(): void
    {
        for ($i = 0; $i < 96; $i++) {
            $user = User::factory()->create(['password' => 'exam-password']);
            $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'exam-password'])->assertOk();
        }
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/auth/login', ['email' => ' BLOCKED@example.com ', 'password' => 'wrong'])->assertUnprocessable();
        }
        $this->postJson('/api/auth/login', ['email' => 'blocked@example.com', 'password' => 'wrong'])->assertStatus(429)->assertHeader('Retry-After')->assertJsonStructure(['retry_after']);
        $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'exam-password'])->assertOk();
    }

    public function test_rehearsal_fixture_command_refuses_to_mutate_the_test_or_application_database(): void
    {
        $before = User::count();
        $this->artisan('exams:prepare-rehearsal', ['--confirm-staging' => true])->assertFailed();
        $this->assertSame($before, User::count());
    }

    public function test_late_cheat_event_cannot_change_expiry_into_a_violation_submission(): void
    {
        $id = $this->start();
        $attempt = $this->exam->attempts()->first();
        $attempt->update(['expires_at' => now()->subMinutes(2)]);
        $this->postJson("/api/student/attempts/$id/cheat-log", ['write_session_id' => $this->device, 'event_id' => (string) Str::uuid(), 'violation_type' => 'tab_switch'])->assertUnprocessable();
        $this->assertSame(AttemptStatus::AutoSubmitted, $attempt->fresh()->status);
        $this->assertSame(0, $attempt->fresh()->violation_count);
    }
}
