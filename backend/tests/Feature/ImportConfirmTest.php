<?php

namespace Tests\Feature;

use App\Enums\Difficulty;
use App\Enums\Role;
use App\Models\DocumentImport;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class ImportConfirmTest extends TestCase
{
    use DatabaseMigrations;

    public function test_import_confirm_creates_questions_and_options(): void
    {
        $teacher = User::create([
            'full_name' => 'Thầy Giáo',
            'email' => 'teacher@demo.vn',
            'password' => 'password',
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $subject = Subject::create([
            'code' => 'TEST101',
            'name' => 'Môn Test',
        ]);

        $category = QuestionCategory::create([
            'subject_id' => $subject->id,
            'created_by' => $teacher->id,
            'name' => 'Chương 1 Test',
        ]);

        $import = DocumentImport::create([
            'uploaded_by' => $teacher->id,
            'original_filename' => 'test.docx',
            'file_path' => 'imports/test.docx',
            'file_type' => 'docx',
            'status' => 'draft',
        ]);

        $token = $teacher->createToken('token')->plainTextToken;

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson("/api/teacher/imports/{$import->id}/confirm", [
                'questions' => [
                    [
                        'content' => 'Câu hỏi test 1',
                        'difficulty' => 'remember',
                        'category_id' => $category->id,
                        'explanation' => 'Giải thích 1',
                        'options' => [
                            ['label' => 'A', 'content' => 'Đáp án A', 'is_correct' => true],
                            ['label' => 'B', 'content' => 'Đáp án B', 'is_correct' => false],
                            ['label' => 'C', 'content' => 'Đáp án C', 'is_correct' => false],
                            ['label' => 'D', 'content' => 'Đáp án D', 'is_correct' => false],
                        ],
                    ],
                ],
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('imported_count', 1);

        $this->assertEquals(1, Question::count());
        $this->assertEquals(4, Question::first()->options()->count());
        $this->assertEquals('completed', $import->fresh()->status);
    }
}

