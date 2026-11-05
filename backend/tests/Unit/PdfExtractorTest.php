<?php

namespace Tests\Unit;

use App\Services\DocumentParser\PdfExtractor;
use App\Services\DocumentParser\QuestionTextParser;
use Tests\Support\DocumentFixtures;
use Tests\TestCase;

class PdfExtractorTest extends TestCase
{
    private function withPdf(string $bytes, callable $assertions): void
    {
        $path = tempnam(sys_get_temp_dir(), 'pdf_test_');
        try {
            file_put_contents($path, $bytes);
            $assertions($path);
        } finally {
            unlink($path);
        }
    }

    public function test_actual_pdf_pages_remain_ordered_including_blank_pages(): void
    {
        $this->withPdf(DocumentFixtures::pdf(['Question 1: First', '', "continued\n*A. Yes B. No C. No D. No\nQuestion 2: Second\nA. No *B. Yes C. No D. No"]), function ($path) {
            $extractor = new PdfExtractor;
            $blocks = $extractor->extractBlocks($path);
            $this->assertSame([1, 2, 3], array_column($blocks, 'source_page'));
            $this->assertSame('', trim($blocks[1]['text']));
            $questions = (new QuestionTextParser)->parseBlocks($blocks);
            $this->assertSame([1, 3], array_column($questions, 'source_page'));
            $this->assertFalse($questions[0]['has_error']);
            $this->assertFalse($questions[1]['has_error']);
            $this->assertStringContainsString('continued', $questions[0]['content']);
            $this->assertIsString($extractor->extract($path));
        });
    }

    public function test_textless_pdf_requests_ocr(): void
    {
        $this->expectExceptionMessage('OCR');
        $this->withPdf(DocumentFixtures::pdf(['', '']), fn ($path) => (new PdfExtractor)->extractBlocks($path));
    }

    public function test_corrupt_pdf_reports_specific_error(): void
    {
        $this->expectExceptionMessage('Không thể đọc PDF');
        $this->withPdf('%PDF-1.4 broken', fn ($path) => (new PdfExtractor)->extractBlocks($path));
    }
}
