<?php

namespace Tests\Feature;

use App\Enums\AttemptStatus;
use App\Enums\ExamType;
use App\Enums\Role;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ExamQuestion;
use App\Models\ExamQuestionSnapshot;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\QuestionOption;
use App\Models\Subject;
use App\Models\User;
use App\Services\AttemptService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StatisticsTest extends TestCase
{
    use DatabaseMigrations;

    public function test_statistics_and_item_analysis_calculate_correctly(): void
    {
        $teacher = User::create([
            'full_name' => 'Thầy Thống Kê',
            'email' => 'teacher@demo.vn',
            'password' => 'password',
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $subject = Subject::create(['code' => 'STAT01', 'name' => 'Toán Thống Kê']);
        $cat = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $teacher->id, 'name' => 'Chương 1']);

        $q = Question::create([
            'category_id' => $cat->id,
            'created_by' => $teacher->id,
            'content' => 'Câu hỏi 1?',
            'difficulty' => 'remember',
            'is_active' => true,
        ]);
        $optA = QuestionOption::create(['question_id' => $q->id, 'label' => 'A', 'content' => 'Đáp án đúng', 'is_correct' => true, 'sort_order' => 1]);
        $optB = QuestionOption::create(['question_id' => $q->id, 'label' => 'B', 'content' => 'Đáp án sai', 'is_correct' => false, 'sort_order' => 2]);

        $exam = Exam::create([
            'teacher_id' => $teacher->id,
            'subject_id' => $subject->id,
            'title' => 'Đề Thống Kê',
            'exam_code' => 'STATEXAM',
            'exam_type' => ExamType::Fixed,
            'duration_minutes' => 30,
            'start_time' => now()->subDay(),
            'end_time' => now()->addDays(2),
            'status' => 'published',
            'total_score_scale' => 10.0,
        ]);

        ExamQuestion::create(['exam_id' => $exam->id, 'question_id' => $q->id, 'score' => 10.0, 'order_index' => 1]);

        // Student 1: score 10 (chose Opt A)
        $st1 = User::create(['full_name' => 'HS 1', 'email' => 'hs1@demo.vn', 'password' => 'pass', 'role' => Role::Student, 'status' => 'active']);
        $att1 = ExamAttempt::create([
            'exam_id' => $exam->id,
            'student_id' => $st1->id,
            'started_at' => now()->subHours(2),
            'expires_at' => now()->subHours(1),
            'submitted_at' => now()->subHours(1),
            'total_questions' => 1,
            'correct_count' => 1,
            'total_score' => 10.0,
            'status' => AttemptStatus::Submitted,
        ]);
        AttemptAnswer::create([
            'attempt_id' => $att1->id,
            'question_id' => $q->id,
            'question_order' => 1,
            'options_order' => [$optA->id, $optB->id],
            'selected_option_id' => $optA->id,
            'max_score' => 10.0,
            'score_earned' => 10.0,
            'is_correct' => true,
        ]);

        // Student 2: score 0 (chose Opt B)
        $st2 = User::create(['full_name' => 'HS 2', 'email' => 'hs2@demo.vn', 'password' => 'pass', 'role' => Role::Student, 'status' => 'active']);
        $att2 = ExamAttempt::create([
            'exam_id' => $exam->id,
            'student_id' => $st2->id,
            'started_at' => now()->subHours(2),
            'expires_at' => now()->subHours(1),
            'submitted_at' => now()->subHours(1),
            'total_questions' => 1,
            'correct_count' => 0,
            'total_score' => 0.0,
            'status' => AttemptStatus::Submitted,
        ]);
        AttemptAnswer::create([
            'attempt_id' => $att2->id,
            'question_id' => $q->id,
            'question_order' => 1,
            'options_order' => [$optA->id, $optB->id],
            'selected_option_id' => $optB->id,
            'max_score' => 10.0,
            'score_earned' => 0.0,
            'is_correct' => false,
        ]);

        $token = $teacher->createToken('token')->plainTextToken;

        // Check Overview
        $overviewRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson("/api/teacher/exams/{$exam->id}/report/overview");
        $overviewRes->assertStatus(200)
            ->assertJsonPath('overview.completed_count', 2)
            ->assertJsonPath('overview.avg_score', 5)
            ->assertJsonPath('overview.max_score', 10)
            ->assertJsonPath('overview.min_score', 0);

        // Check Item Analysis
        $itemsRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson("/api/teacher/exams/{$exam->id}/report/items");
        $itemsRes->assertStatus(200);
        $this->assertEquals(0.5, $itemsRes->json('0.difficulty_p')); // 1 out of 2 correct = 0.5
    }

    public function test_item_analysis_uses_frozen_snapshot_after_bank_question_edited_and_monitor_counts_answered(): void
    {
        $teacher = User::create([
            'full_name' => 'Thầy Snapshot',
            'email' => 'teacher-snap@demo.vn',
            'password' => 'password',
            'role' => Role::Teacher,
            'status' => 'active',
        ]);
        $subject = Subject::create(['code' => 'SNAP01', 'name' => 'Snapshot Subject']);
        $cat = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $teacher->id, 'name' => 'Chương 1']);

        $q = Question::create([
            'category_id' => $cat->id,
            'created_by' => $teacher->id,
            'content' => 'Nội dung gốc trước khi sửa',
            'difficulty' => 'remember',
            'is_active' => true,
        ]);
        $optA = QuestionOption::create(['question_id' => $q->id, 'label' => 'A', 'content' => 'Đáp án A gốc', 'is_correct' => true, 'sort_order' => 1]);
        $optB = QuestionOption::create(['question_id' => $q->id, 'label' => 'B', 'content' => 'Đáp án B gốc', 'is_correct' => false, 'sort_order' => 2]);

        $exam = Exam::create([
            'teacher_id' => $teacher->id,
            'subject_id' => $subject->id,
            'title' => 'Đề Snapshot Item Analysis',
            'exam_code' => 'SNAPEX',
            'exam_type' => ExamType::Fixed,
            'duration_minutes' => 30,
            'start_time' => now()->subMinute(),
            'end_time' => now()->addHour(),
            'status' => 'published',
            'shuffle_questions' => false,
            'shuffle_options' => false,
            'total_score_scale' => 10.0,
        ]);
        ExamQuestion::create(['exam_id' => $exam->id, 'question_id' => $q->id, 'score' => 10.0, 'order_index' => 1]);

        $st1 = User::create(['full_name' => 'SV 1', 'email' => 'sv1@demo.vn', 'password' => 'pass', 'role' => Role::Student, 'status' => 'active']);
        $st2 = User::create(['full_name' => 'SV 2', 'email' => 'sv2@demo.vn', 'password' => 'pass', 'role' => Role::Student, 'status' => 'active']);

        $attempt1 = app(AttemptService::class)->start($exam, $st1);
        Sanctum::actingAs($st1);
        $this->postJson("/api/student/attempts/{$attempt1->id}/submit", [
            'answers' => [['question_id' => $q->id, 'selected_option_id' => $optA->id]],
        ])->assertOk();

        // Student 2 starts and saves an answer without submitting (monitor check)
        $attempt2 = app(AttemptService::class)->start($exam, $st2);
        Sanctum::actingAs($st2);
        $this->putJson("/api/student/attempts/{$attempt2->id}/sync-answers", [
            'answers' => [['question_id' => $q->id, 'selected_option_id' => $optB->id]],
        ])->assertOk();

        // Teacher mutates live question & flips correct answer in Question Bank
        $q->update(['content' => 'Nội dung ĐÃ BỊ SỬA']);
        $optA->update(['content' => 'A đã sửa', 'is_correct' => false]);
        $optB->update(['content' => 'B đã sửa', 'is_correct' => true]);

        Sanctum::actingAs($teacher);
        $itemsRes = $this->getJson("/api/teacher/exams/{$exam->id}/report/items")->assertOk();
        $this->assertSame('Nội dung gốc trước khi sửa', $itemsRes->json('0.content'));
        $this->assertSame('Đáp án A gốc', $itemsRes->json('0.options_distribution.0.content'));
        $this->assertTrue($itemsRes->json('0.options_distribution.0.is_correct'));
        $this->assertFalse($itemsRes->json('0.options_distribution.1.is_correct'));
        $this->assertSame(1, $itemsRes->json('0.options_distribution.0.chosen_count'));
        $this->assertTrue(ExamQuestionSnapshot::where('exam_id', $exam->id)->where('question_id', $q->id)->exists());

        $monitorRes = $this->getJson("/api/teacher/exams/{$exam->id}/monitor")->assertOk();
        $this->assertCount(1, $monitorRes->json());
        $this->assertSame(1, $monitorRes->json('0.answered_count'));
    }
}
