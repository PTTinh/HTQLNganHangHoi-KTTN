<?php

namespace Tests\Unit;

use App\Services\DocumentParser\QuestionTextParser;
use PHPUnit\Framework\TestCase;

class QuestionTextParserTest extends TestCase
{
    private QuestionTextParser $parser;

    protected function setUp(): void
    {
        parent::setUp();
        $this->parser = new QuestionTextParser;
    }

    public function test_parses_standard_question_with_star_answer(): void
    {
        $raw = <<<'EOT'
Câu 1: Thủ đô của Việt Nam là thành phố nào?
*A. Hà Nội
B. Đà Nẵng
C. TP. Hồ Chí Minh
D. Cần Thơ
Lời giải: Hà Nội là thủ đô của nước CHXHCN Việt Nam.
EOT;

        $questions = $this->parser->parse($raw);

        $this->assertCount(1, $questions);
        $q = $questions[0];
        $this->assertEquals(1, $q['question_number']);
        $this->assertStringContainsString('Thủ đô của Việt Nam', $q['content']);
        $this->assertCount(4, $q['options']);
        $this->assertTrue($q['options'][0]['is_correct']);
        $this->assertEquals('Hà Nội', $q['options'][0]['content']);
        $this->assertFalse($q['options'][1]['is_correct']);
        $this->assertStringContainsString('CHXHCN Việt Nam', $q['explanation']);
        $this->assertFalse($q['has_error']);
    }

    public function test_parses_multiple_questions_with_bottom_answer_key(): void
    {
        $raw = <<<'EOT'
Câu 1. Mô hình OSI có bao nhiêu tầng?
A. 4 tầng
B. 5 tầng
C. 7 tầng
D. 8 tầng

Question 2: Giao thức nào hoạt động ở tầng Transport?
A. IP
B. TCP
C. ARP
D. ICMP

--- HẾT ---
BẢNG ĐÁP ÁN
1.C 2.B
EOT;

        $questions = $this->parser->parse($raw);

        $this->assertCount(2, $questions);

        // Q1 correct should be C
        $this->assertFalse($questions[0]['has_error']);
        $correctQ1 = array_values(array_filter($questions[0]['options'], fn ($o) => $o['is_correct']));
        $this->assertCount(1, $correctQ1);
        $this->assertEquals('C', $correctQ1[0]['label']);

        // Q2 correct should be B
        $this->assertFalse($questions[1]['has_error']);
        $correctQ2 = array_values(array_filter($questions[1]['options'], fn ($o) => $o['is_correct']));
        $this->assertCount(1, $correctQ2);
        $this->assertEquals('B', $correctQ2[0]['label']);
    }

    public function test_detects_syntax_errors(): void
    {
        $raw = <<<'EOT'
Câu 1: Câu này bị thiếu đáp án D và không có đáp án đúng
A. Phương án 1
B. Phương án 2
C. Phương án 3
EOT;

        $questions = $this->parser->parse($raw);

        $this->assertCount(1, $questions);
        $q = $questions[0];
        $this->assertTrue($q['has_error']);
        $this->assertNotEmpty($q['errors']);
    }

    public function test_digitization_example_with_bold_answer_and_spaced_delimiter(): void
    {
        $raw = "Câu 1 .Số hóa (Digitization) là gì?\nA. Thay đổi toàn bộ mô hình hoạt động của tổ chức\n** B. Chuyển đổi thông tin, dữ liệu từ dạng vật lý sang dạng số**\n C. Tự động hóa toàn bộ quy trình sản xuất\n D. Tạo ra mô hình kinh doanh mới";
        $questions = $this->parser->parse($raw);
        $this->assertCount(1, $questions);
        $this->assertSame('Số hóa (Digitization) là gì?', $questions[0]['content']);
        $this->assertFalse($questions[0]['has_error']);
        $this->assertSame([false, true, false, false], array_column($questions[0]['options'], 'is_correct'));
        $this->assertStringNotContainsString('**', $questions[0]['options'][1]['content']);
        $this->assertNull($questions[0]['source_page']);
    }

    public function test_heading_variants_nbsp_and_multiline_or_inline_options(): void
    {
        foreach (["Câu\u{00a0}1 .", '1.', 'Question 1:', 'Cau 1)'] as $prefix) {
            $question = $this->parser->parse($prefix."Nội dung?\n*A) Đúng\ntrên hai dòng\nB) Sai C. Sai D. Sai")[0];
            $this->assertSame('Nội dung?', $question['content']);
            $this->assertFalse($question['has_error'], implode('; ', $question['errors']));
            $this->assertSame("Đúng\ntrên hai dòng", $question['options'][0]['content']);
        }
        $this->assertFalse($this->parser->parse('1. Question? *A. Yes B. No C. No D. No')[0]['has_error']);
    }

    public function test_partial_bold_does_not_mark_answer_and_full_multiline_bold_does(): void
    {
        $question = $this->parser->parse("Câu 1: Test\nA. Có **vài từ** đậm\n**B. Đáp án\nnhiều dòng**\nC. Khác\nD. Khác")[0];
        $this->assertSame([false, true, false, false], array_column($question['options'], 'is_correct'));
        $this->assertSame('Có vài từ đậm', $question['options'][0]['content']);
        $this->assertFalse($question['has_error']);
    }

    public function test_patterns_can_be_configured_without_changing_parser(): void
    {
        $parser = new QuestionTextParser(['custom' => ['pattern' => '/^Bài (?<number>\d+) - (?<content>.*)$/u']]);
        $question = $parser->parse("Bài 7 - Tùy chỉnh\n*A. Đúng B. Sai C. Sai D. Sai")[0];
        $this->assertSame(7, $question['question_number']);
        $this->assertSame('Tùy chỉnh', $question['content']);
        $this->assertFalse($question['has_error']);
    }

    public function test_numbered_lists_and_explanations_are_not_new_questions(): void
    {
        $questions = $this->parser->parse("Câu 1: Nội dung\n1. Ý thứ nhất\n2. Ý thứ hai\nTiếp tục\n*A. Đúng B. Sai C. Sai D. Sai\nLời giải:\n1. Bước đầu\n2. Bước sau");
        // A list item with no option structure of its own must remain in the stem.
        $this->assertCount(1, $questions);
        $this->assertStringContainsString('1. Ý thứ nhất', $questions[0]['content']);
        $this->assertStringContainsString('2. Bước sau', $questions[0]['explanation']);
    }

    public function test_errors_identify_missing_duplicate_empty_and_conflicting_options(): void
    {
        $question = $this->parser->parse("Câu 1: Lỗi\n*A. Đúng\nA. Lặp\nB.\n**C. Cũng đúng**\nBẢNG ĐÁP ÁN\n1.B")[0];
        $this->assertTrue($question['has_error']);
        $errors = implode(' ', $question['errors']);
        foreach (['Thiếu phương án: D', 'Nhãn phương án A bị trùng', 'Nội dung phương án B bị trống', 'xung đột'] as $message) {
            $this->assertStringContainsString($message, $errors);
        }
    }

    public function test_pages_survive_question_continuations_and_blank_pages(): void
    {
        $questions = $this->parser->parseBlocks([
            ['text' => 'Question 1: First', 'source_page' => 1],
            ['text' => '', 'source_page' => 2],
            ['text' => "continued\n*A. Yes B. No C. No D. No\nQuestion 2: Second\nA. No *B. Yes C. No D. No", 'source_page' => 3],
        ]);
        $this->assertSame([1, 3], array_column($questions, 'source_page'));
        $this->assertStringContainsString('continued', $questions[0]['content']);
        $this->assertFalse($questions[0]['has_error']);
        $this->assertFalse($questions[1]['has_error']);
    }

    public function test_unrecognized_document_reports_actionable_error(): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('Không nhận diện được câu hỏi');
        $this->parser->parse('Tài liệu không chứa tiêu đề câu hỏi');
    }

    public function test_invalid_pattern_reports_its_configuration_name(): void
    {
        $this->expectExceptionMessage('không hợp lệ: invalid');
        (new QuestionTextParser(['invalid' => ['pattern' => '/[/']]))->parse('Câu 1: Test');
    }
}
