<?php

namespace Tests\Unit;

use App\Services\DocumentParser\DocxExtractor;
use App\Services\DocumentParser\QuestionTextParser;
use Tests\TestCase;

class DocxExtractorTest extends TestCase
{
    public function test_extracts_docx_with_underline_color_and_bottom_key(): void
    {
        $filePath = storage_path('app/public/samples/de_thi_mau.docx');
        $this->assertFileExists($filePath);

        $extractor = new DocxExtractor();
        $text = $extractor->extract($filePath, 999);

        $parser = new QuestionTextParser();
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
}

