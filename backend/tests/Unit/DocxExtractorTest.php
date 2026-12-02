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
            'word/media/image1.png' => DocumentFixtures::png(),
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

    public function test_horizontal_and_vertical_answer_tables_keep_content_and_reading_order(): void
    {
        $body = '';
        foreach (range(1, 4) as $number) {
            $body .= DocumentFixtures::paragraph("Câu {$number}")
                .DocumentFixtures::paragraph('Nội dung nhiều dòng')
                .DocumentFixtures::paragraph('tiếp theo')
                .DocumentFixtures::table([['A. Một', 'B. Hai'], ['C. Ba', 'D. Bốn']]);
        }
        $body .= DocumentFixtures::table([['Câu', '1', '2'], ['Đáp án', 'A', 'B']])
            .DocumentFixtures::table([['Câu', 'Đáp án'], ['3', 'C'], ['4', 'D']]);
        $blocks = $this->extractFixture(DocumentFixtures::docx($body));
        $this->assertSame(0, $blocks[3]['table']['cell']);
        $this->assertSame(1, $blocks[4]['table']['cell']);
        $this->assertSame($blocks[3]['table']['row'], $blocks[4]['table']['row']);
        $this->assertNotSame($blocks[3]['table']['row'], $blocks[5]['table']['row']);
        $questions = (new QuestionTextParser)->parseBlocks($blocks);
        $this->assertCount(4, $questions);
        foreach ($questions as $i => $question) {
            $this->assertFalse($question['has_error'], implode('; ', $question['errors']));
            $this->assertSame("Nội dung nhiều dòng\ntiếp theo", $question['content']);
            $this->assertTrue($question['options'][$i]['is_correct']);
            $this->assertSame('Bốn', $question['options'][3]['content']);
        }
    }

    public function test_unreadable_missing_and_conflicting_table_keys_never_guess(): void
    {
        foreach ([
            [['Câu', '1'], ['Đáp án', '?']],
            [['Câu', '1', '2'], ['Đáp án', '']],
            [['Câu', 'Đáp án'], ['1', 'A'], ['1', 'B']],
            [['Câu', '1']],
        ] as $rows) {
            $blocks = $this->extractFixture(DocumentFixtures::docx(DocumentFixtures::paragraph('Câu 1: Test')
                .DocumentFixtures::paragraph('**A. Styled** B. No C. No D. No')
                .DocumentFixtures::table($rows)));
            $question = (new QuestionTextParser)->parseBlocks($blocks)[0];
            $this->assertTrue($question['has_error']);
            $this->assertNotEmpty($question['answer_key_errors']);
            $this->assertSame([false, false, false, false], array_column($question['options'], 'is_correct'));
            $this->assertSame('No', $question['options'][3]['content']);
        }
    }

    public function test_math_text_images_and_bold_ranges_stay_in_document_order(): void
    {
        Storage::fake('public');
        $math = '<m:oMath><m:f><m:num><m:r><m:t>1</m:t></m:r></m:num><m:den><m:rad><m:e><m:r><m:t>x</m:t></m:r></m:e></m:rad></m:den></m:f></m:oMath>';
        $body = '<w:p><w:r><w:t>Câu 1 — Tính </w:t></w:r>'.$math
            .'<w:r><w:t> rồi xem </w:t><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r>'
            .'<w:r><w:rPr><w:b/></w:rPr><w:t>kết quả</w:t></w:r></w:p>'
            .'<w:p><w:r><w:t>*A. </w:t></w:r><m:oMathPara>'.$math.'</m:oMathPara><w:r><w:t> B. Sai C. Sai D. Sai</w:t></w:r></w:p>'
            .'<w:p><w:r><w:t>Lời giải: </w:t></w:r>'.$math.'</w:p>';
        $blocks = $this->extractFixture(DocumentFixtures::docx($body, [
            'word/_rels/document.xml.rels' => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="media/image1.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/></Relationships>',
            'word/media/image1.png' => DocumentFixtures::png(),
        ]));
        $range = $blocks[0]['bold_ranges'][0];
        $this->assertSame('kết quả', substr($blocks[0]['text'], $range['start'], $range['length']));
        $question = (new QuestionTextParser)->parseBlocks($blocks)[0];
        $this->assertFalse($question['has_error'], implode('; ', $question['errors']));
        $this->assertStringContainsString('Tính $\\frac{1}{\\sqrt{x}}$ rồi xem  <img', $question['content']);
        $this->assertStringEndsWith('kết quả', $question['content']);
        $this->assertSame('$\\frac{1}{\\sqrt{x}}$', $question['options'][0]['content']);
        $this->assertSame('$\\frac{1}{\\sqrt{x}}$', $question['explanation']);
    }

    public function test_three_bold_answer_formats_survive_runs_styles_tables_and_math(): void
    {
        $questions = (new QuestionTextParser)->parseBlocks($this->extractFixture(DocumentFixtures::boldAnswersDocx()));
        $this->assertCount(3, $questions);
        foreach ($questions as $question) {
            $this->assertFalse($question['has_error'], implode('; ', $question['errors']));
            $this->assertSame([false, true, false, false], array_column($question['options'], 'is_correct'));
        }
        $this->assertSame('Tính $x$', $questions[0]['options'][1]['content']);
        $this->assertSame("Đáp án đúng\ntrên hai dòng", $questions[1]['options'][1]['content']);
    }

    public function test_leading_anchored_image_in_heading_paragraph_does_not_merge_into_previous_option(): void
    {
        Storage::fake('public');
        $body = DocumentFixtures::paragraph('Câu 9: Câu trước')
            .DocumentFixtures::paragraph('*A. Một B. Hai C. Ba D. Bốn')
            .'<w:p><w:r><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r>'
            .'<w:r><w:rPr><w:b/></w:rPr><w:t>Câu 10.</w:t></w:r>'
            .'<w:r><w:t xml:space="preserve"> Cho đồ thị như hình vẽ</w:t></w:r></w:p>'
            .DocumentFixtures::paragraph('A. Đáp án A *B. Đáp án B C. Đáp án C D. Đáp án D');

        $blocks = $this->extractFixture(DocumentFixtures::docx($body, [
            'word/_rels/document.xml.rels' => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="media/image1.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/></Relationships>',
            'word/media/image1.png' => DocumentFixtures::png(),
        ]));

        $questions = (new QuestionTextParser)->parseBlocks($blocks);
        $this->assertCount(2, $questions);
        $this->assertSame(9, $questions[0]['question_number']);
        $this->assertSame('Bốn', $questions[0]['options'][3]['content']);
        $this->assertStringNotContainsString('<img', $questions[0]['options'][3]['content']);
        $this->assertSame(10, $questions[1]['question_number']);
        $this->assertStringContainsString('Cho đồ thị như hình vẽ', $questions[1]['content']);
        $this->assertStringContainsString('<img', $questions[1]['content']);
    }

    public function test_rejects_malicious_non_image_external_and_traversal_relationships(): void
    {
        Storage::fake('public');
        $body = DocumentFixtures::paragraph('Câu 1: Kiểm tra bảo mật')
            .'<w:p><w:r>'
            .'<w:drawing><a:blip r:embed="rIdPhp"/></w:drawing>'
            .'<w:drawing><a:blip r:embed="rIdSvg"/></w:drawing>'
            .'<w:drawing><a:blip r:embed="rIdHtml"/></w:drawing>'
            .'<w:drawing><a:blip r:embed="rIdSpoof"/></w:drawing>'
            .'<w:drawing><a:blip r:embed="rIdExternal"/></w:drawing>'
            .'<w:drawing><a:blip r:embed="../../evil"/></w:drawing>'
            .'</w:r></w:p>';

        $rels = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rIdPhp" Target="media/shell.php" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/>'
            .'<Relationship Id="rIdSvg" Target="media/xss.svg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/>'
            .'<Relationship Id="rIdHtml" Target="media/xss.html" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/>'
            .'<Relationship Id="rIdSpoof" Target="media/fake.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/>'
            .'<Relationship Id="rIdExternal" Target="https://evil.example/pic.png" TargetMode="External" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/>'
            .'<Relationship Id="../../evil" Target="media/good.png" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"/>'
            .'</Relationships>';

        $docxBytes = DocumentFixtures::docx($body, [
            'word/_rels/document.xml.rels' => $rels,
            'word/media/shell.php' => '<?php phpinfo(); ?>',
            'word/media/xss.svg' => '<svg onload="alert(1)"/>',
            'word/media/xss.html' => '<script>alert(1)</script>',
            'word/media/fake.png' => '<?php echo 1; ?>',
            'word/media/good.png' => DocumentFixtures::png(),
        ]);

        $path = tempnam(sys_get_temp_dir(), 'docx_sec_');
        try {
            file_put_contents($path, $docxBytes);
            $blocks = (new DocxExtractor)->extractBlocks($path, 'sec');
        } finally {
            unlink($path);
        }

        $files = Storage::disk('public')->allFiles('questions/sec');
        $this->assertSame(['questions/sec/img_evil.png'], $files);
        $this->assertStringNotContainsString('shell.php', $blocks[1]['text']);
        $this->assertStringNotContainsString('fake.png', $blocks[1]['text']);
        $this->assertStringContainsString('questions/sec/img_evil.png', $blocks[1]['text']);
    }
}
