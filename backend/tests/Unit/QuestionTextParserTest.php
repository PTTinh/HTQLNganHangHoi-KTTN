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
        $this->parser = new QuestionTextParser();
    }

    public function test_parses_standard_question_with_star_answer(): void
    {
        $raw = <<<EOT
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
        $raw = <<<EOT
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
        $raw = <<<EOT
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
}

