<?php

namespace Tests\Support;

class DocumentFixtures
{
    public static function paragraph(string $text): string
    {
        return '<w:p><w:r><w:t xml:space="preserve">'.htmlspecialchars($text, ENT_XML1).'</w:t></w:r></w:p>';
    }

    public static function table(array $rows): string
    {
        $xml = '<w:tbl>';
        foreach ($rows as $row) {
            $xml .= '<w:tr>';
            foreach ($row as $cell) {
                $xml .= '<w:tc>'.self::paragraph($cell).'</w:tc>';
            }
            $xml .= '</w:tr>';
        }

        return $xml.'</w:tbl>';
    }

    /** Real Word runs for label-only, content-only and whole-option bold answers. */
    public static function boldAnswersDocx(): string
    {
        $styles = '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            .'<w:style w:styleId="Answer"><w:rPr><w:b/></w:rPr></w:style></w:styles>';
        $bold = '<w:rPr><w:b/></w:rPr>';
        $style = '<w:rPr><w:rStyle w:val="Answer"/></w:rPr>';
        $body = self::paragraph('Câu 1: Chỉ nhãn in đậm')
            .'<w:p><w:r><w:t xml:space="preserve">A. Sai </w:t></w:r>'
            .'<w:r>'.$bold.'<w:t>B</w:t></w:r><w:r><w:t xml:space="preserve">. Tính </w:t></w:r>'
            .'<m:oMath><m:r><m:t>x</m:t></m:r></m:oMath>'
            .'<w:r><w:t xml:space="preserve"> C. Sai D. Sai</w:t></w:r></w:p>'
            .self::paragraph('Câu 2: Chỉ nội dung in đậm')
            .self::paragraph('A. Sai')
            .'<w:tbl><w:tr><w:tc><w:p><w:r><w:t xml:space="preserve">B. </w:t></w:r>'
            .'<w:r>'.$bold.'<w:t xml:space="preserve">Đáp án </w:t></w:r>'
            .'<w:r>'.$style.'<w:t>đúng</w:t></w:r></w:p>'
            .'<w:p><w:r>'.$style.'<w:t>trên hai dòng</w:t></w:r></w:p></w:tc></w:tr></w:tbl>'
            .self::paragraph('C. Sai').self::paragraph('D. Sai')
            .self::paragraph('Câu 3: Toàn bộ phương án in đậm')
            .'<w:p><w:r><w:t xml:space="preserve">A. Có </w:t></w:r>'
            .'<w:r>'.$bold.'<w:t>vài từ</w:t></w:r><w:r><w:t> đậm</w:t></w:r></w:p>'
            .'<w:p><w:pPr><w:pStyle w:val="Answer"/></w:pPr>'
            .'<w:r><w:t>B</w:t></w:r><w:r><w:t xml:space="preserve">. Đáp án </w:t></w:r><w:r><w:t>đúng</w:t></w:r></w:p>'
            .'<w:p><w:pPr><w:pStyle w:val="Answer"/></w:pPr><w:r><w:rPr><w:b w:val="false"/></w:rPr><w:t>C. Sai</w:t></w:r></w:p>'
            .self::paragraph('D. Sai');

        return self::docx($body, ['word/styles.xml' => $styles]);
    }

    /** Minimal valid 1x1 transparent PNG binary with optional trailing comment to distinguish fixtures. */
    public static function png(string $comment = ''): string
    {
        $base = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
            true
        );

        return $comment === '' ? $base : $base.$comment;
    }

    public static function docx(string $body, array $extraParts = []): string
    {
        $path = tempnam(sys_get_temp_dir(), 'docx_test_');
        try {
            $zip = new \ZipArchive;
            $zip->open($path, \ZipArchive::OVERWRITE);
            $zip->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
            $zip->addFromString('word/document.xml', '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body>'.$body.'</w:body></w:document>');
            foreach ($extraParts as $name => $content) {
                $zip->addFromString($name, $content);
            }
            $zip->close();

            return file_get_contents($path);
        } finally {
            unlink($path);
        }
    }

    /** Minimal real PDF with one text stream per page; fixture text is ASCII. */
    public static function pdf(array $pages): string
    {
        $kids = [];
        foreach ($pages as $i => $text) {
            $kids[] = (4 + $i * 2).' 0 R';
        }
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Count '.count($pages).' /Kids ['.implode(' ', $kids).'] >>',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        ];
        foreach ($pages as $i => $text) {
            $stream = "BT /F1 12 Tf 50 750 Td 14 TL\n";
            foreach (explode("\n", $text) as $line) {
                $stream .= '('.str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $line).") Tj T*\n";
            }
            $stream .= 'ET';
            $objects[] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents '.(5 + $i * 2).' 0 R >>';
            $objects[] = '<< /Length '.strlen($stream)." >>\nstream\n".$stream."\nendstream";
        }
        $pdf = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $i => $object) {
            $offsets[] = strlen($pdf);
            $pdf .= ($i + 1)." 0 obj\n".$object."\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= "xref\n0 ".(count($objects) + 1)."\n0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        return $pdf."trailer\n<< /Size ".(count($objects) + 1)." /Root 1 0 R >>\nstartxref\n".$xref."\n%%EOF\n";
    }
}
