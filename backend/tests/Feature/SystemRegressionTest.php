<?php

namespace Tests\Feature;

use App\Enums\AttemptStatus;
use App\Jobs\SendAccountMail;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\Subject;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\AttemptService;
use App\Services\GradingService;
use App\Services\MatrixGeneratorService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Support\DocumentFixtures;
use Tests\TestCase;

class SystemRegressionTest extends TestCase
{
    use DatabaseMigrations;

    private User $teacher;

    private User $student;

    private Exam $exam;

    private Question $question;

    private function user(string $role): User
    {
        return User::create(['full_name' => 'Regression', 'email' => uniqid().'@test.local', 'password' => 'password', 'role' => $role, 'status' => 'active']);
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertSame('doan2_exam_test', config('database.connections.mysql.database'));
        $this->teacher = $this->user('teacher');
        $this->student = $this->user('student');
        $subject = Subject::create(['code' => 'REG', 'name' => 'Regression']);
        $category = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $this->teacher->id, 'name' => 'Parent']);
        $this->question = Question::create(['category_id' => $category->id, 'created_by' => $this->teacher->id, 'content' => 'Question', 'difficulty' => 'remember', 'visibility' => 'private', 'is_active' => true]);
        $this->question->options()->createMany([
            ['label' => 'A', 'content' => 'Yes', 'is_correct' => true],
            ['label' => 'B', 'content' => 'No', 'is_correct' => false],
        ]);
        $this->exam = Exam::create(['teacher_id' => $this->teacher->id, 'subject_id' => $subject->id, 'title' => 'Regression', 'exam_code' => 'REG001', 'exam_type' => 'fixed', 'duration_minutes' => 30, 'start_time' => now()->subMinute(), 'end_time' => now()->addDay(), 'status' => 'published', 'review_mode' => 'full_review']);
        $this->exam->examQuestions()->create(['question_id' => $this->question->id, 'score' => 10, 'order_index' => 1]);
    }

    private function start(): ExamAttempt
    {
        return app(AttemptService::class)->start($this->exam, $this->student);
    }

    public function test_feedback_rejects_question_outside_attempt(): void
    {
        $attempt = $this->start();
        $other = $this->question->replicate();
        $other->save();
        Sanctum::actingAs($this->student);
        $this->postJson("/api/student/attempts/{$attempt->id}/report-question", ['question_id' => $other->id, 'content' => 'Report'])->assertStatus(422);
        $this->assertDatabaseCount('question_feedbacks', 0);
    }

    public function test_foreign_private_and_pending_questions_are_protected(): void
    {
        $other = $this->user('teacher');
        Sanctum::actingAs($this->teacher);
        foreach (['private', 'pending_public'] as $visibility) {
            $this->question->update(['created_by' => $other->id, 'visibility' => $visibility]);
            $this->assertFalse(Question::usableBy($this->teacher->id)->whereKey($this->question->id)->exists());
            $this->getJson("/api/teacher/questions/{$this->question->id}")->assertForbidden();
            $this->putJson("/api/teacher/exams/{$this->exam->id}/questions", ['questions' => [['question_id' => $this->question->id, 'score' => 10]]])->assertForbidden();
            $this->getJson("/api/teacher/exams/{$this->exam->id}/preview")->assertForbidden();
            $this->getJson("/api/teacher/exams/{$this->exam->id}")->assertOk()->assertJsonCount(0, 'exam_questions');
        }
    }

    public function test_both_close_routes_grade_attempts_and_reject_late_answers(): void
    {
        foreach (['teacher', 'admin'] as $role) {
            $this->exam->refresh()->update(['status' => 'published']);
            $attempt = $this->start();
            $actor = $role === 'teacher' ? $this->teacher : $this->user('admin');
            Sanctum::actingAs($actor);
            $path = $role === 'teacher' ? "/api/teacher/exams/{$this->exam->id}/close" : "/api/admin/system/exams/{$this->exam->id}/emergency-close";
            $this->postJson($path)->assertOk();
            $this->assertTrue($attempt->fresh()->isInProgress());
            $this->artisan('attempts:auto-submit')->assertSuccessful();
            $this->assertSame(AttemptStatus::AutoSubmitted, $attempt->fresh()->status);
            Sanctum::actingAs($this->student);
            $this->putJson("/api/student/attempts/{$attempt->id}/sync-answers", ['answers' => []])->assertStatus(422);
            $this->exam->update(['max_attempts' => 0]);
        }
    }

    public function test_no_review_hides_dashboard_scores_and_attempt_summaries(): void
    {
        $attempt = $this->start();
        $attempt->update(['status' => 'submitted', 'total_score' => 9, 'correct_count' => 1, 'submitted_at' => now()]);
        $this->exam->update(['review_mode' => 'no_review']);
        Sanctum::actingAs($this->student);
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('stats.completed_exams', 1)->assertJsonPath('stats.average_score', null)->assertJsonCount(0, 'score_progression');
        $this->postJson('/api/student/exams/find-by-code', ['exam_code' => $this->exam->exam_code])->assertOk()
            ->assertJsonPath('exam.final_score', null)->assertJsonPath('exam.latest_attempt.total_score', null)
            ->assertJsonPath('exam.attempts_history.0.correct_count', null);
    }

    public function test_shuffle_grades_using_stable_question_indices(): void
    {
        Sanctum::actingAs($this->student);
        $questions = [];
        foreach (['A', 'B', 'A', 'B'] as $correct) {
            $questions[] = ['content' => 'Question', 'options' => [['label' => 'A', 'content' => 'A', 'is_correct' => $correct === 'A'], ['label' => 'B', 'content' => 'B', 'is_correct' => $correct === 'B']]];
        }
        $id = $this->postJson('/api/student/practice/decks', ['title' => 'Deck', 'questions' => $questions])->assertCreated()->json('deck.id');
        $shuffled = $this->getJson("/api/student/practice/decks/{$id}?shuffle=true")->assertOk()->json('questions');
        $answers = array_map(fn ($q) => ['question_idx' => $q['question_idx'], 'selected_label' => collect($q['options'])->firstWhere('is_correct', true)['label']], $shuffled);
        $this->postJson("/api/student/practice/decks/{$id}/submit", ['answers' => $answers])->assertOk()->assertJsonPath('score', 10)->assertJsonPath('correct_count', 4);
    }

    public function test_matrix_reserves_child_questions_before_parent_in_original_output_order(): void
    {
        $parent = $this->question->category;
        $child = QuestionCategory::create(['subject_id' => $parent->subject_id, 'parent_id' => $parent->id, 'created_by' => $this->teacher->id, 'name' => 'Child']);
        $this->question->update(['category_id' => $child->id]);
        $parentQuestion = $this->question->replicate();
        $parentQuestion->category_id = $parent->id;
        $parentQuestion->save();
        $rows = array_map(fn ($id) => ['category_id' => $id, 'difficulty' => 'remember', 'question_count' => 1, 'score_per_question' => 5], [$parent->id, $child->id]);
        $service = app(MatrixGeneratorService::class);
        $check = $service->checkAvailability($rows, $this->teacher->id);
        $this->assertTrue($check['is_valid']);
        $this->assertSame($parent->id, $check['rows'][0]['category_id']);
        for ($i = 0; $i < 30; $i++) {
            $picked = $service->pick($rows, $this->teacher->id);
            $this->assertSame([$parentQuestion->id, $this->question->id], array_column($picked, 'question_id'));
        }
    }

    public function test_poll_and_scheduler_respect_configured_grace_and_extended_time(): void
    {
        SystemSetting::setMany(['grace_period_seconds' => 60]);
        $attempt = $this->start();
        $attempt->update(['expires_at' => now()->subSeconds(30)]);
        Sanctum::actingAs($this->student);
        $this->getJson("/api/student/attempts/{$attempt->id}")->assertOk()->assertJsonPath('status', 'in_progress');
        $this->artisan('attempts:auto-submit')->assertSuccessful();
        $this->assertTrue($attempt->fresh()->isInProgress());
        $attempt->update(['expires_at' => now()->addMinutes(5)]);
        $this->assertGreaterThan(290, $this->getJson("/api/student/attempts/{$attempt->id}")->json('remaining_seconds'));
        $attempt->update(['expires_at' => now()->subSeconds(61)]);
        $this->artisan('attempts:auto-submit')->assertSuccessful();
        $this->assertSame(AttemptStatus::AutoSubmitted, $attempt->fresh()->status);
    }

    public function test_manually_closed_after_closed_exam_is_available_in_mistake_notebook(): void
    {
        $attempt = $this->start();
        $this->exam->update(['review_mode' => 'after_closed']);
        app(GradingService::class)->closeExam($this->exam);
        $this->artisan('attempts:auto-submit')->assertSuccessful();
        Sanctum::actingAs($this->student);
        $this->getJson('/api/student/practice/mistakes')->assertOk()->assertJsonPath('total_mistakes', 1);
        $this->getJson("/api/student/attempts/{$attempt->id}")->assertOk()->assertJsonPath('can_view_details', true);
    }

    public function test_reset_password_without_password_sends_one_time_link_and_disables_default_password(): void
    {
        Queue::fake();
        Sanctum::actingAs($this->user('admin'));
        $this->student->update(['password' => 'previous-password']);

        $this->postJson("/api/admin/users/{$this->student->id}/reset-password", [])
            ->assertOk()
            ->assertJsonPath('reset_link_sent', true)
            ->assertJsonPath('default_password', null);

        $freshStudent = $this->student->fresh();
        $this->assertFalse(Hash::check('123456', $freshStudent->password));
        $this->assertFalse(Hash::check('previous-password', $freshStudent->password));

        $mail = Queue::pushed(SendAccountMail::class)->last();
        $this->assertNotNull($mail);

        $resetPayload = [
            'email' => $this->student->email,
            'token' => $mail->secret,
            'password' => 'chosen-pass-99',
            'password_confirmation' => 'chosen-pass-99',
        ];
        $this->postJson('/api/auth/reset-password', $resetPayload)->assertOk();
        $this->assertTrue(Hash::check('chosen-pass-99', $this->student->fresh()->password));
        $this->postJson('/api/auth/reset-password', $resetPayload)->assertUnprocessable();
    }

    public function test_practice_uploads_with_same_image_relationship_do_not_overwrite(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->student);
        $firstImage = DocumentFixtures::png('first-image');
        $secondImage = DocumentFixtures::png('second-image');
        foreach ([$firstImage, $secondImage] as $bytes) {
            $path = tempnam(sys_get_temp_dir(), 'practice');
            try {
                $zip = new \ZipArchive;
                $zip->open($path, \ZipArchive::OVERWRITE);
                $zip->addFromString('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Câu 1: Test</w:t></w:r></w:p></w:body></w:document>');
                $zip->addFromString('word/_rels/document.xml.rels', '<Relationships><Relationship Id="rId1" Target="media/image1.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/></Relationships>');
                $zip->addFromString('word/media/image1.png', $bytes);
                $zip->close();
                $upload = new UploadedFile($path, 'practice.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);
                $this->postJson('/api/student/practice/parse-file', ['file' => $upload])->assertOk();
            } finally {
                if (file_exists($path)) {
                    unlink($path);
                }
            }
        }
        $disk = Storage::disk('public');
        $images = $disk->allFiles('questions');
        $this->assertCount(2, $images);
        $contents = array_map(fn ($path) => $disk->get($path), $images);
        $this->assertContains($firstImage, $contents);
        $this->assertContains($secondImage, $contents);
    }
}
