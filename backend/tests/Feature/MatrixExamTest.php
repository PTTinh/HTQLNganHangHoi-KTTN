<?php

namespace Tests\Feature;

use App\Enums\Difficulty;
use App\Enums\ExamType;
use App\Enums\Role;
use App\Models\Exam;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\QuestionOption;
use App\Models\Subject;
use App\Models\User;
use App\Services\MatrixGeneratorService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class MatrixExamTest extends TestCase
{
    use DatabaseMigrations;

    public function test_matrix_check_detects_insufficient_questions(): void
    {
        $teacher = User::create([
            'full_name' => 'Thầy Mạng',
            'email' => 'teacher@demo.vn',
            'password' => 'password',
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $subject = Subject::create(['code' => 'NET1', 'name' => 'Mạng']);
        $cat = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $teacher->id, 'name' => 'Chương 1']);

        // Only 1 question available
        $q = Question::create([
            'category_id' => $cat->id,
            'created_by' => $teacher->id,
            'content' => 'Câu 1',
            'difficulty' => 'remember',
            'is_active' => true,
        ]);
        QuestionOption::create(['question_id' => $q->id, 'label' => 'A', 'content' => 'Opt A', 'is_correct' => true]);

        $exam = Exam::create([
            'teacher_id' => $teacher->id,
            'subject_id' => $subject->id,
            'title' => 'Đề Ma Trận Test',
            'exam_code' => 'MTXTEST1',
            'exam_type' => ExamType::Matrix,
            'duration_minutes' => 30,
            'start_time' => now(),
            'end_time' => now()->addDays(2),
            'status' => 'draft',
        ]);

        $token = $teacher->createToken('token')->plainTextToken;

        // Request 5 questions when only 1 is available
        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->putJson("/api/teacher/exams/{$exam->id}/matrix", [
                'matrices' => [
                    [
                        'category_id' => $cat->id,
                        'difficulty' => 'remember',
                        'question_count' => 5,
                        'score_per_question' => 2.0,
                    ],
                ],
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('details.is_valid', false);
    }

    public function test_matrix_pick_service_returns_correct_number_of_questions(): void
    {
        $teacher = User::create([
            'full_name' => 'Thầy Mạng',
            'email' => 'teacher@demo.vn',
            'password' => 'password',
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $subject = Subject::create(['code' => 'NET1', 'name' => 'Mạng']);
        $cat = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $teacher->id, 'name' => 'Chương 1']);

        // Create 6 questions
        for ($i = 1; $i <= 6; $i++) {
            $q = Question::create([
                'category_id' => $cat->id,
                'created_by' => $teacher->id,
                'content' => "Câu {$i}",
                'difficulty' => 'understand',
                'is_active' => true,
            ]);
            QuestionOption::create(['question_id' => $q->id, 'label' => 'A', 'content' => 'Opt A', 'is_correct' => true]);
        }

        $service = new MatrixGeneratorService();
        $picked = $service->pick([
            [
                'category_id' => $cat->id,
                'difficulty' => Difficulty::Understand,
                'question_count' => 4,
                'score_per_question' => 2.5,
            ],
        ]);

        $this->assertCount(4, $picked);
        $ids = array_column($picked, 'question_id');
        $this->assertCount(4, array_unique($ids)); // No duplicates
    }
}

