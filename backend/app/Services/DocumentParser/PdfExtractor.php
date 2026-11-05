<?php

namespace App\Services\DocumentParser;

use Smalot\PdfParser\Parser;

class PdfExtractor
{
    public function __construct(private ?Parser $parser = null) {}

    public function extract(string $filePath): string
    {
        return implode("\n", array_column($this->extractBlocks($filePath), 'text'));
    }

    public function extractBlocks(string $filePath): array
    {
        try {
            $pdf = ($this->parser ?? new Parser)->parseFile($filePath);
            $blocks = [];
            foreach (array_values($pdf->getPages()) as $index => $page) {
                $text = str_replace(["\r\n", "\r", "\xC2\xA0"], ["\n", "\n", ' '], $page->getText());
                $blocks[] = ['text' => $text, 'source_page' => $index + 1];
            }
        } catch (\Throwable $e) {
            throw new \RuntimeException('Không thể đọc PDF. Tệp có thể bị hỏng, bị mã hóa hoặc không đúng định dạng PDF.', 0, $e);
        }
        if (trim(implode('', array_column($blocks, 'text'))) === '') {
            throw new \RuntimeException('PDF không có lớp văn bản có thể trích xuất. Hãy dùng PDF có lớp văn bản hoặc thực hiện OCR trước khi tải lên.');
        }

        return $blocks;
    }
}
