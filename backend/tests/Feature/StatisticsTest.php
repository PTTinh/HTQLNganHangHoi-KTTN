<?php

namespace Tests\Feature;

use App\Enums\AttemptStatus;
use App\Enums\ExamType;
use App\Enums\Role;
use App\Models\AttemptAnswer;
use App\Models\Exam;
use App\Models\ExamAttempt;
use App\Models\ExamQuestion;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\QuestionOption;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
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
}
