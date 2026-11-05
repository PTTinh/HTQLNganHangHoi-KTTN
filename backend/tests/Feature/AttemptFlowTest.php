<?php

namespace Tests\Feature;

use App\Enums\AttemptStatus;
use App\Enums\ExamType;
use App\Enums\ReviewMode;
use App\Enums\Role;
use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\Exam;
use App\Models\ExamClassroom;
use App\Models\ExamQuestion;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\QuestionOption;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class AttemptFlowTest extends TestCase
{
    use DatabaseMigrations;

    private User $teacher;
    private User $student;
    private Exam $exam;
    private Question $q1;
    private Question $q2;
    private QuestionOption $q1OptA;
    private QuestionOption $q1OptB;
    private QuestionOption $q2OptA;
    private QuestionOption $q2OptB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->teacher = User::create([
            'full_name' => 'Thầy Giáo Test',
            'email' => 'teacher@demo.vn',
            'password' => 'password',
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $this->student = User::create([
            'full_name' => 'Học Sinh Test',
            'email' => 'student@demo.vn',
            'password' => 'password',
            'role' => Role::Student,
            'student_code' => 'SVTEST01',
            'status' => 'active',
        ]);

        $subject = Subject::create(['code' => 'SUB01', 'name' => 'Môn Học 01']);
        $category = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $this->teacher->id, 'name' => 'Chương 1']);

        // Question 1 (Score 5.0)
        $this->q1 = Question::create([
            'category_id' => $category->id,
            'created_by' => $this->teacher->id,
            'content' => 'Câu 1?',
            'difficulty' => 'remember',
            'explanation' => 'Giải thích 1',
            'is_active' => true,
        ]);
        $this->q1OptA = QuestionOption::create(['question_id' => $this->q1->id, 'label' => 'A', 'content' => 'Đúng', 'is_correct' => true, 'sort_order' => 1]);
        $this->q1OptB = QuestionOption::create(['question_id' => $this->q1->id, 'label' => 'B', 'content' => 'Sai', 'is_correct' => false, 'sort_order' => 2]);

        // Question 2 (Score 5.0)
        $this->q2 = Question::create([
            'category_id' => $category->id,
            'created_by' => $this->teacher->id,
            'content' => 'Câu 2?',
            'difficulty' => 'understand',
            'explanation' => 'Giải thích 2',
            'is_active' => true,
        ]);
        $this->q2OptA = QuestionOption::create(['question_id' => $this->q2->id, 'label' => 'A', 'content' => 'Sai', 'is_correct' => false, 'sort_order' => 1]);
        $this->q2OptB = QuestionOption::create(['question_id' => $this->q2->id, 'label' => 'B', 'content' => 'Đúng', 'is_correct' => true, 'sort_order' => 2]);

        // Classroom
        $classroom = Classroom::create([
            'teacher_id' => $this->teacher->id,
            'subject_id' => $subject->id,
            'name' => 'Lớp 1',
            'class_code' => 'CL001',
            'is_active' => true,
        ]);
        ClassroomMember::create([
            'classroom_id' => $classroom->id,
            'student_id' => $this->student->id,
            'status' => 'approved',
        ]);

        // Exam
        $this->exam = Exam::create([
            'teacher_id' => $this->teacher->id,
            'subject_id' => $subject->id,
            'title' => 'Bài thi trắc nghiệm',
            'exam_code' => 'TESTEXAM1',
            'exam_type' => ExamType::Fixed,
            'duration_minutes' => 30,
            'start_time' => now()->subMinutes(5),
            'end_time' => now()->addDays(1),
            'max_attempts' => 1,
            'total_score_scale' => 10.0,
            'shuffle_questions' => true,
            'shuffle_options' => true,
            'review_mode' => ReviewMode::FullReview,
            'max_cheat_warnings' => 3,
            'status' => 'published',
        ]);

        ExamClassroom::create(['exam_id' => $this->exam->id, 'classroom_id' => $classroom->id]);
        ExamQuestion::create(['exam_id' => $this->exam->id, 'question_id' => $this->q1->id, 'score' => 5.0, 'order_index' => 1]);
        ExamQuestion::create(['exam_id' => $this->exam->id, 'question_id' => $this->q2->id, 'score' => 5.0, 'order_index' => 2]);
    }

    public function test_student_starts_exam_and_receives_paper_without_correct_answers(): void
    {
        $token = $this->student->createToken('token')->plainTextToken;

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/exams/{$this->exam->id}/start");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'attempt_id',
                'remaining_seconds',
                'questions' => [
                    '*' => [
                        'question_id',
                        'question_order',
                        'content',
                        'options' => [
                            '*' => ['id', 'display_label', 'content'],
                        ],
                    ],
                ],
            ]);

        // Ensure is_correct and explanation are NOT leaked in exam paper
        $rawJson = $response->getContent();
        $this->assertStringNotContainsString('"is_correct"', $rawJson);
        $this->assertStringNotContainsString('Giải thích 1', $rawJson);
    }

    public function test_starting_again_while_in_progress_returns_same_attempt(): void
    {
        $token = $this->student->createToken('token')->plainTextToken;

        $res1 = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/exams/{$this->exam->id}/start");
        $attemptId1 = $res1->json('attempt_id');

        // Simulate F5 refresh
        $res2 = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/exams/{$this->exam->id}/start");
        $attemptId2 = $res2->json('attempt_id');

        $this->assertEquals($attemptId1, $attemptId2);
        $this->assertEquals($res1->json('questions.0.question_id'), $res2->json('questions.0.question_id'));
    }

    public function test_autosave_and_submission_grades_correctly(): void
    {
        $token = $this->student->createToken('token')->plainTextToken;

        $startRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/exams/{$this->exam->id}/start");
        $attemptId = $startRes->json('attempt_id');

        // Auto-save: student picks q1 correct option, q2 wrong option
        $syncRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->putJson("/api/student/attempts/{$attemptId}/sync-answers", [
                'answers' => [
                    ['question_id' => $this->q1->id, 'selected_option_id' => $this->q1OptA->id, 'is_flagged' => true],
                    ['question_id' => $this->q2->id, 'selected_option_id' => $this->q2OptA->id, 'is_flagged' => false],
                ],
            ]);
        $syncRes->assertStatus(200);

        // Submit exam
        $submitRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/attempts/{$attemptId}/submit");

        $submitRes->assertStatus(200)
            ->assertJsonPath('result.correct_count', 1)
            ->assertJsonPath('result.total_score', 5)
            ->assertJsonPath('result.status', 'submitted');
    }

    public function test_cheat_detection_forces_submission_when_warnings_exceeded(): void
    {
        $token = $this->student->createToken('token')->plainTextToken;

        $startRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/exams/{$this->exam->id}/start");
        $attemptId = $startRes->json('attempt_id');

        // Violation 1
        $res1 = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/attempts/{$attemptId}/cheat-log", ['violation_type' => 'tab_switch']);
        $res1->assertStatus(200)->assertJsonPath('force_submitted', false);

        // Violation 2
        $res2 = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/attempts/{$attemptId}/cheat-log", ['violation_type' => 'window_blur']);
        $res2->assertStatus(200)->assertJsonPath('force_submitted', false);

        // Violation 3 (Threshold = 3) -> should force submit!
        $res3 = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/student/attempts/{$attemptId}/cheat-log", ['violation_type' => 'exit_fullscreen']);
        $res3->assertStatus(403)->assertJsonPath('force_submitted', true);
    }
}
