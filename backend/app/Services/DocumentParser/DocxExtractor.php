<?php

namespace App\Services\DocumentParser;

use Illuminate\Support\Facades\Storage;
use ZipArchive;

class DocxExtractor
{
    /**
     * Extract formatted text and images from a docx file.
     *
     * @param string $filePath Absolute path or storage path to docx file
     * @param int $importId
     * @return string
     */
    public function extract(string $filePath, int $importId): string
    {
        $zip = new ZipArchive();
        if ($zip->open($filePath) !== true) {
            throw new \RuntimeException('Không thể mở file .docx. File có thể bị hỏng hoặc sai định dạng.');
        }

        // 1. Extract media images and build map of rId -> image public url
        $imageMap = $this->extractImages($zip, $importId);

        // 2. Read word/document.xml
        $xmlContent = $zip->getFromName('word/document.xml');
        $zip->close();

        if (!$xmlContent) {
            throw new \RuntimeException('File .docx không chứa word/document.xml hợp lệ.');
        }

        // 3. Parse XML paragraphs and runs
        return $this->parseXmlToText($xmlContent, $imageMap);
    }

    private function extractImages(ZipArchive $zip, int $importId): array
    {
        $imageMap = []; // rId => public_url
        $relsXml = $zip->getFromName('word/_rels/document.xml.rels');

        if ($relsXml) {
            $sxml = simplexml_load_string($relsXml);
            if ($sxml) {
                foreach ($sxml->Relationship as $rel) {
                    $id = (string) $rel['Id'];
                    $target = (string) $rel['Target'];
                    $type = (string) $rel['Type'];

                    if (str_contains($type, '/image')) {
                        // Target is typically like "media/image1.png"
                        $zipEntry = 'word/' . ltrim($target, '/');
                        $imageBytes = $zip->getFromName($zipEntry);
                        if ($imageBytes !== false) {
                            $ext = pathinfo($target, PATHINFO_EXTENSION) ?: 'png';
                            $fileName = "img_{$id}." . $ext;
                            $relativeStoragePath = "questions/{$importId}/{$fileName}";

                            Storage::disk('public')->put($relativeStoragePath, $imageBytes);
                            $imageMap[$id] = Storage::disk('public')->url($relativeStoragePath);
                        }
                    }
                }
            }
        }

        return $imageMap;
    }

    private function parseXmlToText(string $xmlContent, array $imageMap): string
    {
        // Suppress errors for namespace prefixes
        libxml_use_internal_errors(true);
        $dom = new \DOMDocument();
        $dom->loadXML($xmlContent, LIBXML_NOENT | LIBXML_XINCLUDE | LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors();

        $xpath = new \DOMXPath($dom);
        $xpath->registerNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');
        $xpath->registerNamespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
        $xpath->registerNamespace('r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships');

        // Iterate over paragraphs (<w:p>)
        $paragraphs = $xpath->query('//w:p');
        $outputLines = [];

        foreach ($paragraphs as $p) {
            $lineContent = '';

            // Query runs (<w:r>) inside paragraph
            $runs = $xpath->query('.//w:r', $p);
            foreach ($runs as $r) {
                // Check run properties for underline or highlight or red/distinctive color
                $isCorrectSignal = false;

                $u = $xpath->query('.//w:rPr/w:u', $r);
                if ($u->length > 0 && ($u->item(0)->getAttribute('w:val') !== 'none')) {
                    $isCorrectSignal = true;
                }

                $color = $xpath->query('.//w:rPr/w:color', $r);
                if ($color->length > 0) {
                    $val = strtolower($color->item(0)->getAttribute('w:val'));
                    // Non-black, non-auto color (e.g. red, green) often indicates answer
                    if (!empty($val) && !in_array($val, ['000000', 'auto', '333333'], true)) {
                        $isCorrectSignal = true;
                    }
                }

                $highlight = $xpath->query('.//w:rPr/w:highlight', $r);
                if ($highlight->length > 0 && ($highlight->item(0)->getAttribute('w:val') !== 'none')) {
                    $isCorrectSignal = true;
                }

                // Check text
                $tNodes = $xpath->query('.//w:t', $r);
                $runText = '';
                foreach ($tNodes as $t) {
                    $runText .= $t->nodeValue;
                }

                // Check for embedded drawing image
                $blips = $xpath->query('.//a:blip', $r);
                foreach ($blips as $blip) {
                    $rId = $blip->getAttribute('r:embed');
                    if (isset($imageMap[$rId])) {
                        $runText .= ' <img src="' . htmlspecialchars($imageMap[$rId]) . '" alt="question-image" style="max-width:100%;height:auto;" /> ';
                    }
                }

                if ($isCorrectSignal && !empty(trim($runText))) {
                    $lineContent .= '[[CORRECT]]' . $runText;
                } else {
                    $lineContent .= $runText;
                }
            }

            $outputLines[] = trim($lineContent);
        }

        return implode("\n", $outputLines);
    }
}

