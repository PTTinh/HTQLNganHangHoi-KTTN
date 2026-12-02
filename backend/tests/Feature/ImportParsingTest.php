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

    private function login(string $role = 'teacher'): User
    {
        $user = User::create(['full_name' => 'Import test', 'email' => uniqid().'@test.local', 'password' => 'password', 'role' => $role, 'status' => 'active']);
        Sanctum::actingAs($user);
        Storage::fake('public');
        Storage::fake('local');

        return $user;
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

    private function mathTableDocx(): string
    {
        return DocumentFixtures::docx('<w:p><w:r><w:t>Câu 1 — Tính </w:t></w:r>'
            .'<m:oMath><m:sSup><m:e><m:r><m:t>x</m:t></m:r></m:e><m:sup><m:r><m:t>2</m:t></m:r></m:sup></m:sSup></m:oMath></w:p>'
            .DocumentFixtures::paragraph('A. Một B. Hai C. Ba D. Bốn')
            .DocumentFixtures::table([['Câu', '1'], ['Đáp án', 'B']]));
    }

    public function test_teacher_and_student_receive_same_math_and_table_answers(): void
    {
        $this->login();
        $teacherResponse = $this->postJson('/api/teacher/imports/parse', [
            'file' => UploadedFile::fake()->createWithContent('math.docx', $this->mathTableDocx()),
        ])->assertOk()->assertJsonPath('total_parsed', 1)->assertJsonPath('error_count', 0)
            ->assertJsonPath('draft_questions.0.content', 'Tính ${x}^{2}$')
            ->assertJsonPath('draft_questions.0.options.1.is_correct', true)
            ->assertJsonPath('draft_questions.0.options.3.content', 'Bốn');
        $id = $teacherResponse->json('import_id');
        $questions = $teacherResponse->json('draft_questions');
        $this->putJson("/api/teacher/imports/{$id}/draft", ['questions' => $questions])->assertOk();
        $this->getJson("/api/teacher/imports/{$id}")->assertOk()->assertJsonPath('draft_questions', $questions);

        $this->login('student');
        $this->postJson('/api/student/practice/parse-file', [
            'file' => UploadedFile::fake()->createWithContent('math.docx', $this->mathTableDocx()),
        ])->assertOk()->assertJsonPath('error_count', 0)->assertJsonPath('draft_questions', $questions);
    }

    public function test_table_key_conflicts_survive_draft_save_and_allow_manual_correction(): void
    {
        $this->login();
        $bytes = DocumentFixtures::docx(DocumentFixtures::paragraph('Câu 1')
            .DocumentFixtures::paragraph('Test')
            .DocumentFixtures::paragraph('*A. Một B. Hai C. Ba D. Bốn')
            .DocumentFixtures::table([['Câu', 'Đáp án'], ['1', 'B']]));
        $response = $this->postJson('/api/teacher/imports/parse', [
            'file' => UploadedFile::fake()->createWithContent('conflict.docx', $bytes),
        ])->assertOk()->assertJsonPath('error_count', 1);
        $questions = $response->json('draft_questions');
        $this->assertNotEmpty($questions[0]['answer_key_errors']);
        $this->assertSame([false, false, false, false], array_column($questions[0]['options'], 'is_correct'));
        $id = $response->json('import_id');
        $this->putJson("/api/teacher/imports/{$id}/draft", ['questions' => $questions])->assertOk();
        $this->getJson("/api/teacher/imports/{$id}")->assertOk()->assertJsonPath('draft_questions', $questions);

        $questions[0]['options'][1]['is_correct'] = true;
        $questions[0]['answer_key_errors'] = $questions[0]['errors'] = [];
        $questions[0]['has_error'] = false;
        $this->putJson("/api/teacher/imports/{$id}/draft", ['questions' => $questions])->assertOk();
        $this->getJson("/api/teacher/imports/{$id}")->assertOk()->assertJsonPath('error_count', 0)
            ->assertJsonPath('draft_questions.0.options.1.is_correct', true);
    }

    public function test_bold_answer_formats_are_shared_by_teacher_student_and_saved_draft(): void
    {
        $this->login();
        $response = $this->postJson('/api/teacher/imports/parse', [
            'file' => UploadedFile::fake()->createWithContent('bold.docx', DocumentFixtures::boldAnswersDocx()),
        ])->assertOk()->assertJsonPath('total_parsed', 3)->assertJsonPath('error_count', 0);
        $questions = $response->json('draft_questions');
        foreach ($questions as $question) {
            $this->assertSame([false, true, false, false], array_column($question['options'], 'is_correct'));
        }
        $id = $response->json('import_id');
        $this->putJson("/api/teacher/imports/{$id}/draft", ['questions' => $questions])->assertOk();
        $this->getJson("/api/teacher/imports/{$id}")->assertOk()->assertJsonPath('draft_questions', $questions);

        $this->login('student');
        $this->postJson('/api/student/practice/parse-file', [
            'file' => UploadedFile::fake()->createWithContent('bold.docx', DocumentFixtures::boldAnswersDocx()),
        ])->assertOk()->assertJsonPath('error_count', 0)->assertJsonPath('draft_questions', $questions);
    }

    public function test_original_import_file_is_private_and_requires_owner_or_admin_authorization(): void
    {
        $owner = $this->login('teacher');
        $docxBytes = $this->exampleDocx();

        $parseRes = $this->postJson('/api/teacher/imports/parse', [
            'file' => UploadedFile::fake()->createWithContent('secret_exam.docx', $docxBytes),
        ])->assertOk();

        $importId = $parseRes->json('import_id');
        $import = DocumentImport::findOrFail($importId);

        $this->assertSame("/api/teacher/imports/{$importId}/file", $parseRes->json('file_url'));
        Storage::disk('local')->assertExists($import->file_path);
        Storage::disk('public')->assertMissing($import->file_path);
        $this->get('/storage/'.$import->file_path)->assertNotFound();

        $this->get("/api/teacher/imports/{$importId}/file")->assertOk();

        $otherTeacher = User::create(['full_name' => 'Other Teacher', 'email' => uniqid().'@test.local', 'password' => 'password', 'role' => 'teacher', 'status' => 'active']);
        Sanctum::actingAs($otherTeacher);
        $this->getJson("/api/teacher/imports/{$importId}/file")->assertForbidden();

        $student = User::create(['full_name' => 'Student', 'email' => uniqid().'@test.local', 'password' => 'password', 'role' => 'student', 'status' => 'active']);
        Sanctum::actingAs($student);
        $this->getJson("/api/teacher/imports/{$importId}/file")->assertForbidden();

        $admin = User::create(['full_name' => 'Admin', 'email' => uniqid().'@test.local', 'password' => 'password', 'role' => 'admin', 'status' => 'active']);
        Sanctum::actingAs($admin);
        $this->get("/api/teacher/imports/{$importId}/file")->assertOk();
    }

    public function test_failed_parse_cleans_up_extracted_images_and_uses_unguessable_image_dir(): void
    {
        $this->login('teacher');

        // 1. Successful parse stores images under imp_<id>_<random> and delete cleans it up
        $goodBody = DocumentFixtures::paragraph('Câu 1: Hình bên dưới là gì?')
            .'<w:p><w:r><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r></w:p>'
            .DocumentFixtures::paragraph('*A. Đúng B. Sai C. Sai D. Sai');
        $goodDocx = DocumentFixtures::docx($goodBody, [
            'word/_rels/document.xml.rels' => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="media/image1.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/></Relationships>',
            'word/media/image1.png' => DocumentFixtures::png(),
        ]);

        $res = $this->postJson('/api/teacher/imports/parse', [
            'file' => UploadedFile::fake()->createWithContent('good_img.docx', $goodDocx),
        ])->assertOk();

        $importId = $res->json('import_id');
        $this->assertMatchesRegularExpression("#/storage/questions/imp_{$importId}_[a-z0-9]{16}/#", $res->json('draft_questions.0.content'));
        $this->assertCount(1, Storage::disk('public')->allFiles('questions'));

        $this->deleteJson("/api/teacher/imports/{$importId}")->assertOk();
        $this->assertCount(0, Storage::disk('public')->allFiles('questions'));

        // 2. Failed teacher parse removes extracted orphan images
        $badBody = DocumentFixtures::paragraph('Đoạn văn bản không theo cấu trúc câu hỏi nào')
            .'<w:p><w:r><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r></w:p>';
        $badDocx = DocumentFixtures::docx($badBody, [
            'word/_rels/document.xml.rels' => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="media/image1.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/></Relationships>',
            'word/media/image1.png' => DocumentFixtures::png(),
        ]);

        $this->postJson('/api/teacher/imports/parse', [
            'file' => UploadedFile::fake()->createWithContent('bad_img.docx', $badDocx),
        ])->assertStatus(422);
        $this->assertCount(0, Storage::disk('public')->allFiles('questions'));

        // 3. Failed student practice parse removes extracted orphan images
        $this->login('student');
        $this->postJson('/api/student/practice/parse-file', [
            'file' => UploadedFile::fake()->createWithContent('bad_practice.docx', $badDocx),
        ])->assertStatus(422);
        $this->assertCount(0, Storage::disk('public')->allFiles('questions'));
    }
}
