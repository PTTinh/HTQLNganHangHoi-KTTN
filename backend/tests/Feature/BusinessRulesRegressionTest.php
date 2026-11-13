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
use App\Models\Subject;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\AttemptService;
use App\Services\GradingService;
use App\Services\StatisticsService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Laravel\Sanctum\Sanctum;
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
        $this->postJson("/api/student/attempts/{$attempt->id}/submit", $payload)->assertOk()->assertJsonPath('result.total_score', 0);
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
        $this->postJson('/api/student/practice/decks', ['title' => 'Deck', 'questions' => [$this->questionPayload()]])->assertCreated();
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
}
