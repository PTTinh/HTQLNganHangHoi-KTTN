<?php

namespace App\Services\DocumentParser;

use Smalot\PdfParser\Parser;

class PdfExtractor
{
    public function extract(string $filePath): string
    {
        $parser = new Parser();
        $pdf = $parser->parseFile($filePath);
        $text = $pdf->getText();

        // Normalize special quotes, spaces, and linebreaks
        $text = str_replace(["\r\n", "\r"], "\n", $text);
        // Replace non-breaking space
        $text = str_replace("\xC2\xA0", ' ', $text);

        return $text;
    }
}

