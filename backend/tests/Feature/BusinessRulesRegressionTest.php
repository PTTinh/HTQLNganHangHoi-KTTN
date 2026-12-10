<?php

namespace Tests\Feature;

use App\Enums\AttemptStatus;
use App\Models\AttemptAnswer;
use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\DocumentImport;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\StudentPracticeDeck;
use App\Models\Subject;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\AttemptService;
use App\Services\GradingService;
use App\Services\StatisticsService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Tests\Support\DocumentFixtures;
use Tests\TestCase;

class BusinessRulesRegressionTest extends TestCase
{
    use DatabaseMigrations;

    private User $teacher;

    private User $student;

    private Question $question;

    private Exam $exam;

    protected function setUp(): void
    {
        parent::setUp();
        $this->teacher = User::create(['full_name' => 'Teacher', 'email' => 'teacher@regression.invalid', 'password' => 'password', 'role' => 'teacher', 'status' => 'active']);
        $this->student = User::create(['full_name' => 'Student', 'email' => 'student@regression.invalid', 'password' => 'password', 'role' => 'student', 'status' => 'active']);
        $subject = Subject::create(['code' => 'REG', 'name' => 'Regression']);
        $category = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $this->teacher->id, 'name' => 'Chapter']);
        $this->question = Question::create(['category_id' => $category->id, 'created_by' => $this->teacher->id, 'content' => 'Question', 'difficulty' => 'remember', 'visibility' => 'private']);
        $this->question->options()->createMany([
            ['label' => 'A', 'content' => 'Correct', 'is_correct' => true, 'sort_order' => 1],
            ['label' => 'B', 'content' => 'Incorrect', 'is_correct' => false, 'sort_order' => 2],
        ]);
        $this->exam = Exam::create(['teacher_id' => $this->teacher->id, 'subject_id' => $subject->id, 'title' => 'Regression', 'exam_code' => 'REG', 'exam_type' => 'fixed', 'duration_minutes' => 30, 'start_time' => now()->subMinute(), 'end_time' => now()->addDay(), 'review_mode' => 'full_review', 'status' => 'published', 'max_cheat_warnings' => 2]);
        $this->exam->examQuestions()->create(['question_id' => $this->question->id, 'score' => 10, 'order_index' => 1]);
    }

    private function startAttempt(): ExamAttempt
    {
        Sanctum::actingAs($this->student);

        return app(AttemptService::class)->start($this->exam, $this->student);
    }

    private function answers(bool $correct = true): array
    {
        return ['answers' => [['question_id' => $this->question->id, 'selected_option_id' => $this->question->options()->where('is_correct', $correct)->first()->id]]];
    }

    private function questionPayload(): array
    {
        return ['category_id' => $this->question->category_id, 'content' => 'Updated', 'difficulty' => 'remember', 'options' => $this->question->options->map(fn ($opt) => ['id' => $opt->id, 'label' => $opt->label, 'content' => $opt->content.' updated', 'is_correct' => (bool) $opt->is_correct])->all()];
    }

    public function test_active_attempt_cannot_reveal_result_in_any_review_mode(): void
    {
        $attempt = $this->startAttempt();
        foreach (['full_review', 'after_closed', 'score_only', 'no_review'] as $mode) {
            $this->exam->update(['review_mode' => $mode]);
            $response = $this->getJson("/api/student/attempts/{$attempt->id}/result")->assertUnprocessable();
            $response->assertJsonMissingPath('questions')->assertJsonMissingPath('total_score');
            $this->assertSame(AttemptStatus::InProgress, $attempt->fresh()->status);
        }
    }

    public function test_expired_result_grades_saved_answers_before_review(): void
    {
        $attempt = $this->startAttempt();
        $this->putJson("/api/student/attempts/{$attempt->id}/sync-answers", $this->answers())->assertOk();
        $attempt->update(['expires_at' => now()->subMinute()]);
        $this->getJson("/api/student/attempts/{$attempt->id}/result")->assertOk()->assertJsonPath('status', 'auto_submitted')->assertJsonPath('total_score', 10);
    }

    public function test_foreign_option_is_ignored_on_submit_and_saved_answer_is_preserved(): void
    {
        $attempt = $this->startAttempt();
        $this->putJson("/api/student/attempts/{$attempt->id}/sync-answers", $this->answers(false))->assertOk();
        $other = $this->question->replicate();
        $other->save();
        $option = $other->options()->create(['label' => 'A', 'content' => 'Foreign', 'is_correct' => true]);
        $payload = ['answers' => [['question_id' => $this->question->id, 'selected_option_id' => $option->id]]];
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $payload)->assertOk()->assertJsonPath('accepted_final_answers', false)->assertJsonPath('result.total_score', 0);
        $this->assertSame($this->answers(false)['answers'][0]['selected_option_id'], $attempt->answers()->first()->selected_option_id);
    }

    public function test_grading_join_does_not_credit_a_corrupted_cross_question_reference(): void
    {
        $attempt = $this->startAttempt();
        $other = $this->question->replicate();
        $other->save();
        $option = $other->options()->create(['label' => 'A', 'content' => 'Foreign', 'is_correct' => true]);
        $attempt->answers()->update(['selected_option_id' => $option->id]);
        $graded = app(GradingService::class)->grade($attempt);
        $this->assertEquals(0, $graded->total_score);
        $this->assertFalse($attempt->answers()->first()->is_correct);
    }

    public function test_late_submit_ignores_new_answers_and_preserves_saved_correct_answer(): void
    {
        $attempt = $this->startAttempt();
        $this->putJson("/api/student/attempts/{$attempt->id}/sync-answers", $this->answers())->assertOk();
        $attempt->update(['expires_at' => now()->subMinutes(5)]);
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $this->answers(false))->assertOk()->assertJsonPath('result.status', 'auto_submitted')->assertJsonPath('result.total_score', 10);
    }

    public function test_late_submit_cannot_add_an_unsaved_correct_answer(): void
    {
        $attempt = $this->startAttempt();
        $attempt->update(['expires_at' => now()->subMinutes(5)]);
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $this->answers())->assertOk()->assertJsonPath('result.status', 'auto_submitted')->assertJsonPath('result.total_score', 0);
    }

    public function test_submit_within_configured_grace_accepts_final_answer(): void
    {
        $this->freezeTime();
        SystemSetting::setMany(['grace_period_seconds' => 15]);
        $attempt = $this->startAttempt();
        $attempt->update(['expires_at' => now()->subSeconds(14)]);
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $this->answers())->assertOk()->assertJsonPath('result.status', 'submitted')->assertJsonPath('result.total_score', 10);
    }

    public function test_closed_exam_ignores_final_answers_even_before_attempt_deadline(): void
    {
        $attempt = $this->startAttempt();
        $this->exam->update(['status' => 'closed']);
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $this->answers())->assertOk()->assertJsonPath('result.status', 'auto_submitted')->assertJsonPath('result.total_score', 0);
    }

    public function test_ended_exam_ignores_final_answers_and_repeated_submit_is_stable(): void
    {
        $attempt = $this->startAttempt();
        $this->exam->update(['end_time' => now()->subSecond()]);
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $this->answers())->assertOk()->assertJsonPath('result.status', 'auto_submitted')->assertJsonPath('result.total_score', 0);
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $this->answers())->assertOk()->assertJsonPath('total_score', 0);
    }

    public function test_question_update_preserves_option_ids_selection_and_order_with_or_without_ids(): void
    {
        $attempt = $this->startAttempt();
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $this->answers())->assertOk();
        $before = $attempt->answers()->first();
        Sanctum::actingAs($this->teacher);
        foreach ([true, false] as $withIds) {
            $payload = $this->questionPayload();
            if (! $withIds) {
                foreach ($payload['options'] as &$opt) {
                    unset($opt['id']);
                }
                unset($opt);
            } else {
                $payload['options'] = array_reverse($payload['options']);
            }
            $this->putJson("/api/teacher/questions/{$this->question->id}", $payload)->assertOk();
            $after = $before->fresh();
            $this->assertSame($before->selected_option_id, $after->selected_option_id);
            $this->assertSame($before->options_order, $after->options_order);
            $this->assertEqualsCanonicalizing($before->options_order, $this->question->options()->pluck('id')->all());
        }
    }

    public function test_used_question_cannot_change_option_count_or_use_foreign_or_duplicate_ids(): void
    {
        $this->startAttempt();
        Sanctum::actingAs($this->teacher);
        $payload = $this->questionPayload();
        $payload['options'][] = ['label' => 'C', 'content' => 'Extra', 'is_correct' => false];
        $this->putJson("/api/teacher/questions/{$this->question->id}", $payload)->assertUnprocessable();
        $payload = $this->questionPayload();
        $payload['options'][1]['id'] = $payload['options'][0]['id'];
        $this->putJson("/api/teacher/questions/{$this->question->id}", $payload)->assertUnprocessable();
        $payload['options'][1]['id'] = 999999;
        $this->putJson("/api/teacher/questions/{$this->question->id}", $payload)->assertUnprocessable();
        $this->assertSame('Question', $this->question->fresh()->content);
        $this->assertSame(2, $this->question->options()->count());
    }

    public function test_unused_question_can_add_and_remove_options_without_replacing_retained_ids(): void
    {
        Sanctum::actingAs($this->teacher);
        $payload = $this->questionPayload();
        $ids = array_column($payload['options'], 'id');
        $payload['options'][] = ['label' => 'C', 'content' => 'Extra', 'is_correct' => false];
        $this->putJson("/api/teacher/questions/{$this->question->id}", $payload)->assertOk();
        $this->assertSame(3, $this->question->options()->count());
        array_pop($payload['options']);
        $this->putJson("/api/teacher/questions/{$this->question->id}", $payload)->assertOk();
        $this->assertSame($ids, $this->question->options()->orderBy('sort_order')->pluck('id')->all());
    }

    public function test_confirm_import_rejects_replay_and_enforces_exactly_one_correct_option(): void
    {
        Sanctum::actingAs($this->teacher);
        $import = DocumentImport::create(['uploaded_by' => $this->teacher->id, 'original_filename' => 'test.docx', 'file_path' => 'imports/test.docx', 'file_type' => 'docx', 'status' => 'draft']);
        $question = $this->questionPayload();
        foreach ([0, 2] as $correctCount) {
            $question['options'][0]['is_correct'] = $correctCount === 2;
            $question['options'][1]['is_correct'] = $correctCount === 2;
            $this->postJson("/api/teacher/imports/{$import->id}/confirm", ['questions' => [$question]])->assertUnprocessable();
            $this->assertSame('draft', $import->fresh()->status);
        }
        $this->postJson("/api/teacher/imports/{$import->id}/confirm", ['questions' => [$this->questionPayload()]])->assertCreated();
        $this->postJson("/api/teacher/imports/{$import->id}/confirm", ['questions' => [$this->questionPayload()]])->assertUnprocessable();
        $this->assertSame(1, Question::where('import_id', $import->id)->count());
    }

    public function test_practice_deck_search_filters_owned_decks_before_pagination(): void
    {
        $create = fn (User $owner, string $title, ?string $filename = null) => StudentPracticeDeck::create([
            'student_id' => $owner->id, 'title' => $title, 'original_filename' => $filename,
            'questions_json' => [$this->questionPayload()], 'question_count' => 1,
        ]);

        $old = $create($this->student, 'Bộ đề đầu tiên', 'OnTap_100%.docx');
        $create($this->student, 'Bộ đề tên gần giống', 'OnTapA100X.docx');
        for ($index = 0; $index < 9; $index++) {
            $create($this->student, 'Bộ đề mới '.$index);
        }
        $create($this->student, 'Ôn tập OnTap theo tên');
        $create(User::factory()->create(['role' => 'student']), 'OnTap của sinh viên khác', 'OnTap_100%.docx');

        Sanctum::actingAs($this->student);
        $url = '/api/student/practice/decks';
        $this->getJson($url)->assertOk()->assertJsonPath('total', 12)->assertJsonCount(10, 'data');
        $this->getJson("$url?search=ontap&per_page=2")->assertOk()->assertJsonPath('total', 3)->assertJsonCount(2, 'data');
        $this->getJson("$url?search=ontap&per_page=2&page=2")->assertOk()->assertJsonPath('data.0.id', $old->id);
        $this->getJson("$url?search=".rawurlencode('_100%'))->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $old->id);
    }

    public function test_practice_deck_requires_exactly_one_correct_option(): void
    {
        Sanctum::actingAs($this->student);
        $question = $this->questionPayload();
        foreach ([0, 2] as $correctCount) {
            foreach ($question['options'] as &$opt) {
                $opt['is_correct'] = $correctCount === 2;
            }
            unset($opt);
            $this->postJson('/api/student/practice/decks', ['title' => 'Deck', 'questions' => [$question]])->assertUnprocessable();
        }
        $duplicate = $this->questionPayload();
        $duplicate['options'][1]['label'] = 'A';
        $this->postJson('/api/student/practice/decks', ['title' => 'Deck', 'questions' => [$duplicate]])->assertUnprocessable();

        $deckId = $this->postJson('/api/student/practice/decks', ['title' => 'Deck', 'questions' => [$this->questionPayload()]])->assertCreated()->json('deck.id');

        $updatedQuestion = $this->questionPayload();
        $updatedQuestion['options'][0]['is_correct'] = false;
        $updatedQuestion['options'][1]['is_correct'] = true;

        $this->putJson("/api/student/practice/decks/{$deckId}", [
            'title' => 'Updated Deck',
            'description' => 'Fixed key',
            'questions' => [$updatedQuestion],
        ])->assertOk()->assertJsonPath('deck.title', 'Updated Deck');

        $this->postJson("/api/student/practice/decks/{$deckId}/submit", [
            'answers' => [['question_idx' => 0, 'selected_label' => 'B']],
        ])->assertOk()->assertJsonPath('correct_count', 1)->assertJsonPath('score', 10);

        $otherStudent = User::create(['full_name' => 'Other Student', 'email' => 'other-practice@regression.invalid', 'password' => 'password', 'role' => 'student', 'status' => 'active']);
        Sanctum::actingAs($otherStudent);
        $this->putJson("/api/student/practice/decks/{$deckId}", [
            'title' => 'Hijack',
            'questions' => [$updatedQuestion],
        ])->assertNotFound();
    }

    public function test_mistake_notebook_filters_by_subject_and_obeys_review_policy(): void
    {
        $attempt = $this->startAttempt();
        app(GradingService::class)->grade($attempt);
        $this->getJson('/api/student/practice/mistakes?subject_id='.$this->exam->subject_id)->assertOk()->assertJsonPath('total_mistakes', 1)->assertJsonPath('mistakes.0.subject_id', $this->exam->subject_id);
        $subject = Subject::create(['code' => 'OTHER', 'name' => 'Other']);
        $this->getJson('/api/student/practice/mistakes?subject_id='.$subject->id)->assertOk()->assertJsonPath('total_mistakes', 0);
        $this->exam->update(['review_mode' => 'score_only']);
        $this->getJson('/api/student/practice/mistakes')->assertOk()->assertJsonPath('total_mistakes', 0);
    }

    public function test_cheat_logs_stop_at_threshold_and_cannot_mutate_finished_attempt(): void
    {
        $attempt = $this->startAttempt();
        $payload = ['violation_type' => 'tab_switch'];
        $this->postJson("/api/student/attempts/{$attempt->id}/cheat-log", $payload)->assertOk()->assertJsonPath('violation_count', 1);
        $this->postJson("/api/student/attempts/{$attempt->id}/cheat-log", $payload)->assertForbidden()->assertJsonPath('force_submitted', true);
        $this->postJson("/api/student/attempts/{$attempt->id}/cheat-log", $payload)->assertUnprocessable();
        $this->assertSame(AttemptStatus::Violated, $attempt->fresh()->status);
        $this->assertSame(2, $attempt->fresh()->violation_count);
        $this->assertSame(2, $attempt->cheatLogs()->count());
    }

    public function test_overview_counts_distinct_students_instead_of_attempts(): void
    {
        $classroom = Classroom::create(['teacher_id' => $this->teacher->id, 'subject_id' => $this->exam->subject_id, 'name' => 'Class', 'class_code' => 'REG']);
        $this->exam->classrooms()->attach($classroom);
        ClassroomMember::create(['classroom_id' => $classroom->id, 'student_id' => $this->student->id, 'status' => 'approved']);
        $other = User::create(['full_name' => 'Other', 'email' => 'other@regression.invalid', 'password' => 'password', 'role' => 'student', 'status' => 'active']);
        ClassroomMember::create(['classroom_id' => $classroom->id, 'student_id' => $other->id, 'status' => 'approved']);
        $attempt = $this->startAttempt();
        app(GradingService::class)->grade($attempt);
        $repeat = $attempt->fresh()->replicate();
        $repeat->attempt_number = 2;
        $repeat->save();
        $overview = app(StatisticsService::class)->getOverview($this->exam);
        $this->assertSame(1, $overview['not_started_count']);
        $this->assertSame(1, $overview['completed_students_count']);
        $this->assertSame(2, $overview['completed_count']);
    }

    public function test_matrix_discrimination_counts_only_attempts_that_received_the_question(): void
    {
        $this->exam->update(['exam_type' => 'matrix']);
        for ($i = 0; $i < 8; $i++) {
            $attempt = ExamAttempt::create(['exam_id' => $this->exam->id, 'student_id' => $this->student->id, 'attempt_number' => $i + 1, 'started_at' => now()->subHour(), 'expires_at' => now(), 'submitted_at' => now(), 'total_questions' => 1, 'status' => 'submitted', 'total_score' => 10 - $i]);
            if (in_array($i, [0, 7], true)) {
                AttemptAnswer::create(['attempt_id' => $attempt->id, 'question_id' => $this->question->id, 'question_order' => 1, 'options_order' => $this->question->options()->pluck('id')->all(), 'max_score' => 10, 'is_correct' => $i === 0, 'score_earned' => $i === 0 ? 10 : 0]);
            }
        }
        $items = app(StatisticsService::class)->getItemAnalysis($this->exam);
        $this->assertSame(2, $items[0]['attempt_count']);
        $this->assertEquals(1, $items[0]['discrimination_d']);
    }

    public function test_exam_and_attempt_datetimes_do_not_drift_under_asia_ho_chi_minh_timezone(): void
    {
        $prevTz = config('app.timezone');
        $prevPhpTz = date_default_timezone_get();

        config(['app.timezone' => 'Asia/Ho_Chi_Minh']);
        date_default_timezone_set('Asia/Ho_Chi_Minh');

        try {
            $exam = Exam::create([
                'teacher_id' => $this->teacher->id,
                'subject_id' => $this->exam->subject_id,
                'title' => 'Timezone Check',
                'exam_code' => 'TZCHECK1',
                'exam_type' => 'fixed',
                'duration_minutes' => 60,
                'start_time' => '2026-11-25T03:00:00.000Z',
                'end_time' => '2026-11-25T05:00:00.000Z',
                'status' => 'published',
            ]);

            $raw = DB::table('exams')->where('id', $exam->id)->first(['start_time', 'end_time']);
            $this->assertSame('2026-11-25 10:00:00', $raw->start_time);
            $this->assertSame('2026-11-25 12:00:00', $raw->end_time);

            $reloaded = Exam::findOrFail($exam->id);
            $this->assertSame('2026-11-25T03:00:00.000000Z', $reloaded->start_time->toISOString());
            $this->assertSame('2026-11-25T05:00:00.000000Z', $reloaded->end_time->toISOString());
        } finally {
            config(['app.timezone' => $prevTz]);
            date_default_timezone_set($prevPhpTz);
        }
    }

    public function test_add_time_allows_sync_resume_and_submit_after_exam_end_time(): void
    {
        $this->freezeTime();
        $attempt = $this->startAttempt();
        $attempt->update(['expires_at' => now()->addSeconds(5)]);
        $this->exam->update(['end_time' => now()->subSeconds(5)]);

        Sanctum::actingAs($this->teacher);
        $this->postJson("/api/teacher/exams/{$this->exam->id}/attempts/{$attempt->id}/add-time", [
            'minutes' => 5,
        ])->assertOk();

        $this->assertTrue($attempt->fresh()->is_time_extended);

        Sanctum::actingAs($this->student);
        // F5 resume still returns active paper even though exam.end_time passed
        $this->postJson("/api/student/exams/{$this->exam->id}/start")->assertOk()->assertJsonPath('attempt_id', $attempt->id);
        $this->getJson("/api/student/attempts/{$attempt->id}")->assertOk()->assertJsonPath('status', 'in_progress');
        $this->putJson("/api/student/attempts/{$attempt->id}/sync-answers", $this->answers())->assertOk();
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $this->answers())
            ->assertOk()
            ->assertJsonPath('result.status', 'submitted')
            ->assertJsonPath('result.total_score', 10);
    }

    public function test_token_revocation_and_last_active_admin_protection(): void
    {
        $admin = User::create(['full_name' => 'Only Admin', 'email' => 'only-admin@regression.invalid', 'password' => 'password', 'role' => 'admin', 'status' => 'active']);
        $adminToken = $admin->createToken('admin-session')->plainTextToken;
        $studentToken = $this->student->createToken('student-session')->plainTextToken;

        // Admin cannot demote or lock the sole active admin via update()
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->putJson("/api/admin/users/{$admin->id}", [
                'full_name' => 'Only Admin',
                'email' => $admin->email,
                'role' => 'teacher',
                'status' => 'active',
            ])->assertUnprocessable();

        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->putJson("/api/admin/users/{$admin->id}", [
                'full_name' => 'Only Admin',
                'email' => $admin->email,
                'role' => 'admin',
                'status' => 'locked',
            ])->assertUnprocessable();

        // Locking student revokes all Sanctum tokens
        $this->assertSame(1, PersonalAccessToken::where('tokenable_id', $this->student->id)->count());
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->patchJson("/api/admin/users/{$this->student->id}/toggle-status")
            ->assertOk()
            ->assertJsonPath('status', 'locked');
        $this->assertSame(0, PersonalAccessToken::where('tokenable_id', $this->student->id)->count());

        // Resetting password revokes all existing tokens
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->patchJson("/api/admin/users/{$this->student->id}/toggle-status")
            ->assertOk();
        $this->student->createToken('old-student-token');
        $this->withHeader('Authorization', "Bearer {$adminToken}")
            ->postJson("/api/admin/users/{$this->student->id}/reset-password", ['password' => 'newpass123'])
            ->assertOk();
        $this->assertSame(0, PersonalAccessToken::where('tokenable_id', $this->student->id)->count());

        // Student changing password revokes other devices while keeping current token
        $this->student->update(['password' => Hash::make('oldpass123')]);
        $currentToken = $this->student->createToken('current-device')->plainTextToken;
        $otherToken = $this->student->createToken('other-device')->plainTextToken;
        $this->assertNotEmpty($studentToken);

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', "Bearer {$currentToken}")
            ->putJson('/api/auth/password', [
                'current_password' => 'oldpass123',
                'new_password' => 'updatedpass123',
                'new_password_confirmation' => 'updatedpass123',
            ])->assertOk();
        $this->assertSame(1, PersonalAccessToken::where('tokenable_id', $this->student->id)->count());

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', "Bearer {$otherToken}")
            ->getJson('/api/auth/me')
            ->assertUnauthorized();

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', "Bearer {$currentToken}")
            ->getJson('/api/auth/me')
            ->assertOk();
    }

    public function test_exam_classroom_assignment_enforces_ownership_and_subject_match(): void
    {
        $otherTeacher = User::create(['full_name' => 'Other Teacher', 'email' => 'other-teacher@regression.invalid', 'password' => 'password', 'role' => 'teacher', 'status' => 'active']);
        $otherSubject = Subject::create(['code' => 'OTH2', 'name' => 'Other Subject']);

        $foreignClass = Classroom::create(['teacher_id' => $otherTeacher->id, 'subject_id' => $this->exam->subject_id, 'name' => 'Foreign Class', 'class_code' => 'FOR1']);
        $wrongSubjectClass = Classroom::create(['teacher_id' => $this->teacher->id, 'subject_id' => $otherSubject->id, 'name' => 'Wrong Subject Class', 'class_code' => 'WRG1']);

        Sanctum::actingAs($this->teacher);

        $basePayload = [
            'subject_id' => $this->exam->subject_id,
            'title' => 'Assigned Exam',
            'exam_type' => 'fixed',
            'duration_minutes' => 30,
            'start_time' => now()->toISOString(),
            'end_time' => now()->addDay()->toISOString(),
        ];

        $this->postJson('/api/teacher/exams', array_merge($basePayload, ['classroom_ids' => [$foreignClass->id]]))->assertForbidden();
        $this->postJson('/api/teacher/exams', array_merge($basePayload, ['classroom_ids' => [$wrongSubjectClass->id]]))->assertUnprocessable();
    }

    public function test_category_rejects_cross_subject_and_descendant_cycle_parents(): void
    {
        $root = $this->question->category;
        $child = QuestionCategory::create(['subject_id' => $root->subject_id, 'parent_id' => $root->id, 'created_by' => $this->teacher->id, 'name' => 'Child']);
        $otherSubject = Subject::create(['code' => 'CAT2', 'name' => 'Other Cat Subject']);
        $otherCat = QuestionCategory::create(['subject_id' => $otherSubject->id, 'created_by' => $this->teacher->id, 'name' => 'Foreign Cat']);

        Sanctum::actingAs($this->teacher);

        $this->postJson('/api/teacher/categories', [
            'subject_id' => $root->subject_id,
            'parent_id' => $otherCat->id,
            'name' => 'Cross Subject',
        ])->assertUnprocessable();

        $this->putJson("/api/teacher/categories/{$root->id}", [
            'name' => 'Root',
            'parent_id' => $child->id,
        ])->assertUnprocessable();

        // Even with a corrupted DB cycle, getAllDescendantIds terminates safely
        DB::table('question_categories')->where('id', $root->id)->update(['parent_id' => $child->id]);
        $descendants = $root->fresh()->getAllDescendantIds();
        $this->assertEqualsCanonicalizing([$root->id, $child->id], $descendants);
    }

    public function test_teacher_attempt_detail_always_shows_answers_and_student_sees_closed_after_closed_exams(): void
    {
        $classroom = Classroom::create(['teacher_id' => $this->teacher->id, 'subject_id' => $this->exam->subject_id, 'name' => 'Review Class', 'class_code' => 'REV1']);
        $this->exam->classrooms()->attach($classroom);
        ClassroomMember::create(['classroom_id' => $classroom->id, 'student_id' => $this->student->id, 'status' => 'approved']);

        $attempt = $this->startAttempt();
        app(GradingService::class)->grade($attempt, AttemptStatus::Submitted->value, $this->answers()['answers']);

        // Under no_review, student cannot view score/details, but teacher still sees full attempt details
        $this->exam->update(['review_mode' => 'no_review']);
        Sanctum::actingAs($this->teacher);
        $this->getJson("/api/teacher/exams/{$this->exam->id}/attempts/{$attempt->id}")
            ->assertOk()
            ->assertJsonPath('can_view_score', true)
            ->assertJsonPath('can_view_details', true)
            ->assertJsonPath('questions.0.is_correct', true);

        // Under after_closed + closed status, student still sees the exam in their list to review answers
        $this->exam->update(['review_mode' => 'after_closed']);
        app(GradingService::class)->closeExam($this->exam);

        Sanctum::actingAs($this->student);
        $this->getJson('/api/student/exams')
            ->assertOk()
            ->assertJsonPath('0.id', $this->exam->id)
            ->assertJsonPath('0.can_take', false);

        $this->getJson("/api/student/attempts/{$attempt->id}/result")
            ->assertOk()
            ->assertJsonPath('can_view_details', true);
    }

    public function test_practice_deck_cleanup_removes_unused_extracted_images(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->student);

        $path = tempnam(sys_get_temp_dir(), 'prac_clean');
        try {
            $zip = new \ZipArchive;
            $zip->open($path, \ZipArchive::OVERWRITE);
            $zip->addFromString('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Câu 1: Test</w:t></w:r></w:p></w:body></w:document>');
            $zip->addFromString('word/_rels/document.xml.rels', '<Relationships><Relationship Id="rId1" Target="media/image1.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/></Relationships>');
            $zip->addFromString('word/media/image1.png', DocumentFixtures::png());
            $zip->close();

            $upload = new UploadedFile($path, 'practice.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);
            $this->postJson('/api/student/practice/parse-file', ['file' => $upload])->assertOk();
        } finally {
            if (file_exists($path)) {
                unlink($path);
            }
        }

        $files = Storage::disk('public')->allFiles('questions');
        $this->assertCount(1, $files);
        $imageUrl = Storage::disk('public')->url($files[0]);

        $question = $this->questionPayload();
        $question['content'] = 'Question with <img src="'.$imageUrl.'" />';

        $deckId = $this->postJson('/api/student/practice/decks', [
            'title' => 'Image Deck',
            'questions' => [$question],
        ])->assertCreated()->json('deck.id');

        $this->deleteJson("/api/student/practice/decks/{$deckId}")->assertOk();
        $this->assertCount(0, Storage::disk('public')->allFiles('questions'));
    }

    private function draftImport(): DocumentImport
    {
        return DocumentImport::create([
            'uploaded_by' => $this->teacher->id, 'original_filename' => 'test.docx',
            'file_path' => 'imports/test.docx', 'file_type' => 'docx', 'status' => 'draft',
        ]);
    }

    private function importedExamSettings(): array
    {
        return [
            'title' => 'Imported exam', 'subject_id' => $this->exam->subject_id, 'duration_minutes' => 30,
            'start_time' => now()->subMinute()->toIso8601String(), 'end_time' => now()->addDay()->toIso8601String(),
        ];
    }

    private function otherCategory(): QuestionCategory
    {
        $subject = Subject::create(['code' => 'OTHER', 'name' => 'Other subject']);

        return QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $this->teacher->id, 'name' => 'Other chapter']);
    }

    public function test_imported_exam_freezes_the_confirmed_paper_before_the_first_attempt(): void
    {
        Sanctum::actingAs($this->teacher);
        $import = $this->draftImport();
        $payload = $this->questionPayload() + ['explanation' => 'Original reasoning'];
        $examId = $this->postJson("/api/teacher/imports/{$import->id}/confirm", [
            'questions' => [$payload], 'create_exam' => $this->importedExamSettings(),
        ])->assertCreated()->assertJsonPath('exam.status', 'published')->json('exam.id');
        $question = $import->questions()->sole();
        $this->assertDatabaseHas('exam_question_snapshots', ['exam_id' => $examId, 'question_id' => $question->id]);
        $options = $question->options()->orderBy('sort_order')->get();
        $edit = $payload;
        $edit['content'] = 'Changed stem';
        $edit['explanation'] = 'Changed reasoning';
        $edit['options'] = $options->map(fn ($o, $i) => [
            'id' => $o->id, 'label' => $o->label, 'content' => 'Changed '.$o->label, 'is_correct' => $i === 1,
        ])->all();
        $this->putJson("/api/teacher/questions/{$question->id}", $edit)->assertOk();

        Sanctum::actingAs($this->student);
        $device = (string) Str::uuid();
        $paper = $this->postJson("/api/student/exams/{$examId}/start", ['write_session_id' => $device])->assertOk()
            ->assertJsonPath('questions.0.content', $payload['content'])->assertJsonMissingPath('questions.0.options.0.is_correct');
        $this->assertEqualsCanonicalizing(array_column($payload['options'], 'content'), array_column($paper->json('questions.0.options'), 'content'));
        $attemptId = $paper->json('attempt_id');
        $this->postJson("/api/student/attempts/{$attemptId}/submit", [
            'write_session_id' => $device,
            'answers' => [['question_id' => $question->id, 'selected_option_id' => $options->first()->id, 'base_version' => 0]],
        ])->assertOk()->assertJsonPath('result.total_score', 10);
        $this->getJson("/api/student/attempts/{$attemptId}/result")->assertOk()
            ->assertJsonPath('questions.0.content', $payload['content'])
            ->assertJsonPath('questions.0.explanation', 'Original reasoning')->assertJsonPath('questions.0.is_correct', true);
    }

    public function test_mixed_subject_import_keeps_draft_intact_and_still_allows_bank_only_import(): void
    {
        Sanctum::actingAs($this->teacher);
        $import = $this->draftImport();
        $questions = [$this->questionPayload(), array_replace($this->questionPayload(), ['category_id' => $this->otherCategory()->id])];
        $url = "/api/teacher/imports/{$import->id}/confirm";
        $this->postJson($url, ['questions' => $questions, 'create_exam' => $this->importedExamSettings()])
            ->assertUnprocessable()->assertJsonValidationErrors('questions.1.category_id');
        $this->assertSame('draft', $import->fresh()->status);
        $this->assertSame(0, $import->questions()->count());
        $this->assertSame(0, $import->exams()->count());
        $this->postJson($url, ['questions' => $questions])->assertCreated()->assertJsonPath('imported_count', 2);
        $this->assertDatabaseCount('exam_question_snapshots', 0);
    }

    public function test_fixed_exam_rejects_other_subject_on_save_and_on_publishing_a_legacy_draft(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->exam->update(['status' => 'draft']);
        $url = "/api/teacher/exams/{$this->exam->id}";
        $valid = ['question_id' => $this->question->id, 'score' => 1];
        $this->putJson($url.'/questions', ['questions' => [$valid]])->assertOk();
        $other = $this->question->replicate();
        $other->category_id = $this->otherCategory()->id;
        $other->save();
        $previousId = $this->exam->examQuestions()->sole()->id;
        $this->putJson($url.'/questions', ['questions' => [$valid, ['question_id' => $other->id, 'score' => 2]]])
            ->assertUnprocessable()->assertJsonValidationErrors('questions.1.question_id');
        $this->assertEquals($previousId, $this->exam->examQuestions()->sole()->id);
        $this->exam->examQuestions()->create(['question_id' => $other->id, 'score' => 2, 'order_index' => 2]);
        $this->getJson($url)->assertOk()
            ->assertJsonPath('exam_questions.0.question.category.subject_id', $this->exam->subject_id)
            ->assertJsonPath('exam_questions.1.question.category.subject_id', $other->category->subject_id);
        $this->postJson($url.'/publish')->assertUnprocessable()->assertJsonValidationErrors('questions.1.question_id');
        $this->assertSame('draft', $this->exam->fresh()->status);
    }

    public function test_matrix_subject_is_checked_on_preflight_save_and_publish(): void
    {
        Sanctum::actingAs($this->teacher);
        $this->exam->update(['exam_type' => 'matrix', 'status' => 'draft']);
        $url = "/api/teacher/exams/{$this->exam->id}";
        $row = ['category_id' => $this->question->category_id, 'difficulty' => 'remember', 'question_count' => 1, 'score_per_question' => 1];
        $other = array_replace($row, ['category_id' => $this->otherCategory()->id]);
        $this->postJson('/api/teacher/exams/matrix/check', ['matrices' => [$row]])->assertOk()->assertJsonPath('is_valid', true);
        $this->putJson($url.'/matrix', ['matrices' => [$row]])->assertOk();
        $id = $this->exam->matrices()->sole()->id;
        $this->postJson('/api/teacher/exams/matrix/check', ['subject_id' => $this->exam->subject_id, 'matrices' => [$row, $other]])
            ->assertUnprocessable()->assertJsonValidationErrors('matrices.1.category_id');
        $this->putJson($url.'/matrix', ['matrices' => [$row, $other]])
            ->assertUnprocessable()->assertJsonValidationErrors('matrices.1.category_id');
        $this->assertSame($id, $this->exam->matrices()->sole()->id);
        $this->exam->matrices()->create($other);
        $this->postJson($url.'/publish')->assertUnprocessable()->assertJsonValidationErrors('matrices.1.category_id');
        $this->assertSame('draft', $this->exam->fresh()->status);
    }
}
