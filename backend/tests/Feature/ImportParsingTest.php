<?php

namespace Tests\Feature;

use App\Models\DocumentImport;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Support\DocumentFixtures;
use Tests\TestCase;

class ImportParsingTest extends TestCase
{
    use DatabaseMigrations;

    private function login(string $role = 'teacher'): void
    {
        Sanctum::actingAs(User::create(['full_name' => 'Import test', 'email' => uniqid().'@test.local', 'password' => 'password', 'role' => $role, 'status' => 'active']));
        Storage::fake('public');
    }

    private function exampleDocx(): string
    {
        return DocumentFixtures::docx(DocumentFixtures::paragraph('Câu 1 .Số hóa (Digitization) là gì?')
            .DocumentFixtures::paragraph('A. Thay đổi toàn bộ mô hình hoạt động của tổ chức')
            .'<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>B. Chuyển đổi thông tin, dữ liệu từ dạng vật lý sang dạng số</w:t></w:r></w:p>'
            .DocumentFixtures::paragraph('C. Tự động hóa toàn bộ quy trình sản xuất')
            .DocumentFixtures::paragraph('D. Tạo ra mô hình kinh doanh mới'));
    }

    public function test_teacher_imports_example_with_bold_answer_and_can_reopen_draft(): void
    {
        $this->login();
        $response = $this->postJson('/api/teacher/imports/parse', ['file' => UploadedFile::fake()->createWithContent('digitization.docx', $this->exampleDocx())]);
        $response->assertOk()->assertJsonPath('total_parsed', 1)->assertJsonPath('error_count', 0)
            ->assertJsonPath('draft_questions.0.content', 'Số hóa (Digitization) là gì?')
            ->assertJsonPath('draft_questions.0.source_page', null)
            ->assertJsonPath('draft_questions.0.options.1.is_correct', true);
        $this->getJson('/api/teacher/imports/'.$response->json('import_id'))->assertOk()
            ->assertJsonPath('draft_questions', $response->json('draft_questions'));
    }

    public function test_pdf_source_page_survives_draft_edit_save_and_reopen(): void
    {
        $this->login();
        $bytes = DocumentFixtures::pdf(['Question 1: First', '', "continued\n*A. Yes B. No C. No D. No\nQuestion 2: Second\nA. No *B. Yes C. No D. No"]);
        $response = $this->postJson('/api/teacher/imports/parse', ['file' => UploadedFile::fake()->createWithContent('pages.pdf', $bytes)]);
        $response->assertOk()->assertJsonPath('total_parsed', 2)->assertJsonPath('error_count', 0)
            ->assertJsonPath('draft_questions.0.source_page', 1)->assertJsonPath('draft_questions.1.source_page', 3);
        $questions = $response->json('draft_questions');
        $questions[0]['content'] = 'Edited question';
        $id = $response->json('import_id');
        $this->putJson("/api/teacher/imports/{$id}/draft", ['questions' => $questions])->assertOk();
        $this->getJson("/api/teacher/imports/{$id}")->assertOk()->assertJsonPath('draft_questions.0.content', 'Edited question')
            ->assertJsonPath('draft_questions.0.source_page', 1)->assertJsonPath('draft_questions.1.source_page', 3);
        $this->assertSame(3, DocumentImport::findOrFail($id)->draft_data['questions'][1]['source_page']);
    }

    public function test_student_practice_uses_same_docx_and_pdf_parsing(): void
    {
        $this->login('student');
        $this->postJson('/api/student/practice/parse-file', ['file' => UploadedFile::fake()->createWithContent('practice.docx', $this->exampleDocx())])
            ->assertOk()->assertJsonPath('error_count', 0)->assertJsonPath('draft_questions.0.options.1.is_correct', true);
        $this->postJson('/api/student/practice/parse-file', ['file' => UploadedFile::fake()->createWithContent('practice.pdf', DocumentFixtures::pdf(['', "1. Practice?\n*A. Yes B. No C. No D. No"]))])
            ->assertOk()->assertJsonPath('error_count', 0)->assertJsonPath('draft_questions.0.source_page', 2);
    }

    public function test_document_failures_are_422_with_actionable_messages(): void
    {
        $this->login();
        foreach ([
            ['broken.docx', DocumentFixtures::docx('<w:p>'), 'XML không hợp lệ'],
            ['image.pdf', DocumentFixtures::pdf(['']), 'OCR'],
            ['unknown.docx', DocumentFixtures::docx(DocumentFixtures::paragraph('Không có câu hỏi')), 'Không nhận diện được câu hỏi'],
        ] as [$filename, $bytes, $message]) {
            $response = $this->postJson('/api/teacher/imports/parse', ['file' => UploadedFile::fake()->createWithContent($filename, $bytes)]);
            $response->assertStatus(422);
            $this->assertStringContainsString($message, $response->json('message'));
        }
        $this->assertSame(3, DocumentImport::where('status', 'failed')->count());
    }

    public function test_configured_pattern_and_question_errors_are_retained_in_draft(): void
    {
        $this->login();
        config(['document_parser.question_patterns' => ['custom' => ['pattern' => '/^Bài (?<number>\d+) - (?<content>.*)$/u']]]);
        $bytes = DocumentFixtures::docx(DocumentFixtures::paragraph('Bài 9 - Custom')
            .DocumentFixtures::paragraph('*A. One A. Duplicate B. Two C. Three'));
        $response = $this->postJson('/api/teacher/imports/parse', ['file' => UploadedFile::fake()->createWithContent('custom.docx', $bytes)]);
        $response->assertOk()->assertJsonPath('error_count', 1)->assertJsonPath('draft_questions.0.question_number', 9);
        $errors = implode(' ', $response->json('draft_questions.0.errors'));
        $this->assertStringContainsString('Thiếu phương án: D', $errors);
        $this->assertStringContainsString('Nhãn phương án A bị trùng', $errors);
        $this->getJson('/api/teacher/imports/'.$response->json('import_id'))->assertOk()
            ->assertJsonPath('draft_questions.0.errors', $response->json('draft_questions.0.errors'));
    }
}
