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

    public function test_bold_label_content_and_entire_option_each_identify_the_answer(): void
    {
        foreach (['**B.** Đúng', '**B**. Đúng', 'B. **Đúng**', '**B. Đúng**', "B. **Đúng\ntrên hai dòng**"] as $answer) {
            foreach (["\n", '  '] as $separator) {
                $question = $this->parser->parse('Câu 1: Test'.$separator.'A. Sai'.$separator.$answer.$separator.'C. Sai'.$separator.'D. Sai')[0];
                $this->assertFalse($question['has_error'], implode('; ', $question['errors']));
                $this->assertSame([false, true, false, false], array_column($question['options'], 'is_correct'));
            }
        }
    }

    public function test_partial_content_bold_empty_content_and_multiple_bold_answers_are_not_guessed(): void
    {
        foreach ([
            'A. Một **vài** từ B. Sai C. Sai D. Sai',
            'A. Một B. Sai C. Sai D.',
            '**A.** Một B. **Hai** C. Sai D. Sai',
        ] as $body) {
            $question = $this->parser->parse("Câu 1: Test\n".$body)[0];
            $this->assertTrue($question['has_error']);
            $this->assertSame([false, false, false, false], array_column($question['options'], 'is_correct'));
        }
    }

    public function test_explicit_answer_sources_take_priority_over_label_or_content_bold(): void
    {
        foreach (['**A.** Sai', 'A. **Sai**'] as $styledOption) {
            foreach ([
                $styledOption.' *B. Đúng C. Sai D. Sai',
                $styledOption." B. Đúng C. Sai D. Sai\nĐáp án: B",
                $styledOption." B. Đúng C. Sai D. Sai\nBảng đáp án\n1.B",
            ] as $body) {
                $question = $this->parser->parse("Câu 1: Test\n".$body)[0];
                $this->assertFalse($question['has_error'], implode('; ', $question['errors']));
                $this->assertSame([false, true, false, false], array_column($question['options'], 'is_correct'));
            }
        }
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

    public function test_bare_and_dash_headings_keep_incomplete_questions(): void
    {
        foreach (['Câu 1', 'Question 1', 'Cau 1 -', 'Câu 1 –', 'Question 1 —'] as $heading) {
            $questions = $this->parser->parse($heading."\nNội dung\n*A. Đúng B. Sai C. Sai D. Sai\nCâu 2\nCâu chưa có phương án");
            $this->assertCount(2, $questions);
            $this->assertSame('Nội dung', $questions[0]['content']);
            $this->assertFalse($questions[0]['has_error']);
            $this->assertTrue($questions[1]['has_error']);
            $this->assertSame([], $questions[1]['options']);
        }
    }

    public function test_numbered_steps_in_explanation_with_option_like_text_are_not_headings(): void
    {
        $questions = $this->parser->parse("Câu 1: Test\n*A. Yes B. No C. No D. No\nLời giải:\n1. So sánh\nA. Một B. Hai\n2. Kết luận\nCâu 2: Tiếp\n*A. Yes B. No C. No D. No");
        $this->assertCount(2, $questions);
        $this->assertStringContainsString('1. So sánh', $questions[0]['explanation']);
    }

    public function test_numbered_questions_can_follow_an_explanation(): void
    {
        $questions = $this->parser->parse("1. First\n*A. Yes B. No C. No D. No\nLời giải: Nội dung giải thích\n2. Second\n*A. Yes B. No C. No D. No");
        $this->assertCount(2, $questions);
        $this->assertSame('Nội dung giải thích', $questions[0]['explanation']);
        $this->assertSame('Second', $questions[1]['content']);
    }

    public function test_answer_section_variants_and_pair_separators(): void
    {
        foreach (['Đáp án', 'Bảng đáp án:', 'Answer key:', 'ĐÁP ÁN CHI TIẾT'] as $heading) {
            foreach (['1.A', '1-A', '1: A', '1=A', '1)a'] as $pair) {
                $question = $this->parser->parse("Câu 1: Test\nA. Yes B. No C. No D. No\n{$heading}\n{$pair}")[0];
                $this->assertFalse($question['has_error'], implode('; ', $question['errors']));
                $this->assertSame('No', $question['options'][3]['content']);
                $this->assertTrue($question['options'][0]['is_correct']);
            }
        }
    }

    public function test_explicit_answers_override_formatting_but_conflicts_never_select_an_answer(): void
    {
        $question = $this->parser->parse("Câu 1: Test\n**A. Styled** B. Yes C. No D. No\nĐáp án: B")[0];
        $this->assertFalse($question['has_error']);
        $this->assertSame([false, true, false, false], array_column($question['options'], 'is_correct'));

        foreach (["*A. Yes B. No C. No D. No\nĐáp án: B", "A. Yes B. No C. No D. No\nĐáp án: E", "A. Yes B. No C. No D. No\nBảng đáp án\n1.A 1.B", "**A. Yes** B. No C. No D. No\nĐáp án: ?", "**A. Yes** B. No C. No D. No\nĐáp án: A, B", "**A. Yes** B. No C. No D. No\nĐáp án\n1.?"] as $body) {
            $question = $this->parser->parse("Câu 1: Test\n".$body)[0];
            $this->assertTrue($question['has_error']);
            $this->assertNotEmpty($question['answer_key_errors']);
            $this->assertSame([false, false, false, false], array_column($question['options'], 'is_correct'));
        }
    }

    public function test_duplicate_question_numbers_require_manual_answer_confirmation(): void
    {
        $questions = $this->parser->parse("Câu 1: First\n*A. Yes B. No C. No D. No\nCâu 1: Second\nA. No *B. Yes C. No D. No\nĐáp án\n1.A");
        $this->assertCount(2, $questions);
        foreach ($questions as $question) {
            $this->assertTrue($question['has_error']);
            $this->assertStringContainsString('bị trùng', implode(' ', $question['answer_key_errors']));
            $this->assertSame([false, false, false, false], array_column($question['options'], 'is_correct'));
        }
    }

    public function test_leading_images_and_shared_context_images_attach_to_next_question(): void
    {
        $raw = <<<'EOT'
Câu 9. Nội dung câu 9
*A. A9 B. B9 C. C9 D. D9
<img src="http://localhost/img10.png" alt="q10" /> Câu 10. Cho đồ thị như hình vẽ
A. A10 *B. B10 C. C10 D. D10
Dùng ngữ liệu sau để trả lời câu hỏi 12, 13.
<img src="http://localhost/img12.png" alt="q12" />
Câu 12. Biên độ là
*A. 10 cm B. 20 cm C. 5 cm D. 15 cm
EOT;

        $questions = $this->parser->parse($raw);
        $this->assertCount(3, $questions);
        $this->assertSame([9, 10, 12], array_column($questions, 'question_number'));

        $this->assertSame('D9', $questions[0]['options'][3]['content']);
        $this->assertStringContainsString('Cho đồ thị như hình vẽ', $questions[1]['content']);
        $this->assertStringContainsString('img10.png', $questions[1]['content']);

        $this->assertSame('D10', $questions[1]['options'][3]['content']);
        $this->assertStringContainsString('Dùng ngữ liệu sau để trả lời câu hỏi 12, 13.', $questions[2]['content']);
        $this->assertStringContainsString('img12.png', $questions[2]['content']);
        $this->assertStringContainsString('Biên độ là', $questions[2]['content']);
    }

    public function test_option_with_only_image_on_next_line_is_preserved_in_option(): void
    {
        $raw = <<<'EOT'
Câu 1. Chọn hình đúng
*A. Hình 1
B. Hình 2
C. Hình 3
D.
<img src="http://localhost/optD.png" alt="optD" />
Câu 2. Câu tiếp theo
*A. Một B. Hai C. Ba D. Bốn
EOT;

        $questions = $this->parser->parse($raw);
        $this->assertCount(2, $questions);
        $this->assertStringContainsString('optD.png', $questions[0]['options'][3]['content']);
        $this->assertSame('Câu tiếp theo', $questions[1]['content']);
    }
}
