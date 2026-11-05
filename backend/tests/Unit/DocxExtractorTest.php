<?php

namespace Tests\Unit;

use App\Services\DocumentParser\DocxExtractor;
use App\Services\DocumentParser\QuestionTextParser;
use Illuminate\Support\Facades\Storage;
use Tests\Support\DocumentFixtures;
use Tests\TestCase;

class DocxExtractorTest extends TestCase
{
    public function test_extracts_docx_with_underline_color_and_bottom_key(): void
    {
        $filePath = storage_path('app/public/samples/de_thi_mau.docx');
        $this->assertFileExists($filePath);

        $extractor = new DocxExtractor;
        $text = $extractor->extract($filePath, 999);

        $parser = new QuestionTextParser;
        $questions = $parser->parse($text);

        $this->assertCount(3, $questions);

        // Q1 (underline): correct is A
        $this->assertFalse($questions[0]['has_error']);
        $q1Correct = array_values(array_filter($questions[0]['options'], fn ($o) => $o['is_correct']));
        $this->assertCount(1, $q1Correct);
        $this->assertEquals('A', $q1Correct[0]['label']);

        // Q2 (color red): correct is C
        $this->assertFalse($questions[1]['has_error']);
        $q2Correct = array_values(array_filter($questions[1]['options'], fn ($o) => $o['is_correct']));
        $this->assertCount(1, $q2Correct);
        $this->assertEquals('C', $q2Correct[0]['label']);

        // Q3 (bottom key): correct is B
        $this->assertFalse($questions[2]['has_error']);
        $q3Correct = array_values(array_filter($questions[2]['options'], fn ($o) => $o['is_correct']));
        $this->assertCount(1, $q3Correct);
        $this->assertEquals('B', $q3Correct[0]['label']);
    }

    private function extractFixture(string $bytes): array
    {
        $path = tempnam(sys_get_temp_dir(), 'docx_');
        try {
            file_put_contents($path, $bytes);

            return (new DocxExtractor)->extractBlocks($path, 'test');
        } finally {
            unlink($path);
        }
    }

    public function test_paragraphs_tables_nested_tables_and_bold_runs_keep_reading_order(): void
    {
        Storage::fake('public');
        $boldAnswer = '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">B. Chuyển đổi </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>dữ liệu sang dạng số</w:t></w:r></w:p>';
        $body = DocumentFixtures::paragraph('Câu 1 .Số hóa là gì?')
            .'<w:tbl><w:tr><w:tc>'.DocumentFixtures::paragraph('A. Thay đổi mô hình')
            .'<w:tbl><w:tr><w:tc>'.$boldAnswer.'</w:tc></w:tr></w:tbl></w:tc>'
            .'<w:tc>'.DocumentFixtures::paragraph('C. Tự động hóa').'</w:tc></w:tr>'
            .'<w:tr><w:tc>'.DocumentFixtures::paragraph('D. Mô hình mới').'</w:tc></w:tr></w:tbl>'
            .DocumentFixtures::paragraph('Question 2: After table')
            .DocumentFixtures::paragraph('*A. Yes B. No C. No D. No');
        $blocks = $this->extractFixture(DocumentFixtures::docx($body));
        $this->assertCount(7, $blocks);
        $this->assertSame('B. Chuyển đổi dữ liệu sang dạng số', $blocks[2]['text']);
        $this->assertCount(2, $blocks[2]['bold_ranges']);
        $questions = (new QuestionTextParser)->parseBlocks($blocks);
        $this->assertCount(2, $questions);
        $this->assertSame('Số hóa là gì?', $questions[0]['content']);
        $this->assertSame([false, true, false, false], array_column($questions[0]['options'], 'is_correct'));
        $this->assertFalse($questions[0]['has_error']);
        $this->assertFalse($questions[1]['has_error']);
        $this->assertNull($questions[0]['source_page']);
    }

    public function test_bold_styles_explicit_false_breaks_tabs_and_images_are_preserved(): void
    {
        Storage::fake('public');
        $styles = '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:styleId="BoldAnswer"><w:rPr><w:b/></w:rPr></w:style></w:styles>';
        $body = DocumentFixtures::paragraph('Câu 1: Test')
            .'<w:p><w:r><w:t>A. Một</w:t><w:tab/><w:t>phần</w:t><w:br/><w:t>tiếp theo</w:t></w:r></w:p>'
            .'<w:p><w:pPr><w:pStyle w:val="BoldAnswer"/></w:pPr><w:r><w:t>B. Đúng</w:t></w:r></w:p>'
            .'<w:p><w:pPr><w:pStyle w:val="BoldAnswer"/></w:pPr><w:r><w:rPr><w:b w:val="0"/></w:rPr><w:t>C. Sai</w:t></w:r></w:p>'
            .'<w:p><w:r><w:t>D. Ảnh</w:t><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r></w:p>';
        $blocks = $this->extractFixture(DocumentFixtures::docx($body, [
            'word/styles.xml' => $styles,
            'word/_rels/document.xml.rels' => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="media/image1.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/></Relationships>',
            'word/media/image1.png' => 'image-bytes',
        ]));
        $this->assertSame("A. Một\tphần\ntiếp theo", $blocks[1]['text']);
        $this->assertSame([], $blocks[3]['bold_ranges']);
        $this->assertStringContainsString('<img src=', $blocks[4]['text']);
        Storage::disk('public')->assertExists('questions/test/img_rId1.png');
        $question = (new QuestionTextParser)->parseBlocks($blocks)[0];
        $this->assertFalse($question['has_error']);
        $this->assertTrue($question['options'][1]['is_correct']);
    }

    public function test_invalid_document_xml_reports_part_name(): void
    {
        $this->expectExceptionMessage('word/document.xml');
        $this->extractFixture(DocumentFixtures::docx('<w:p>'));
    }

    public function test_missing_document_xml_has_specific_message(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'docx_');
        try {
            $zip = new \ZipArchive;
            $zip->open($path, \ZipArchive::OVERWRITE);
            $zip->addFromString('other.xml', '<root/>');
            $zip->close();
            $this->expectExceptionMessage('không chứa word/document.xml');
            (new DocxExtractor)->extractBlocks($path, 'test');
        } finally {
            unlink($path);
        }
    }
}
