<?php

namespace App\Services\DocumentParser;

use Illuminate\Support\Facades\Storage;
use ZipArchive;

class DocxExtractor
{
    /**
     * Extract formatted text and images from a docx file.
     *
     * @param  string  $filePath  Absolute path or storage path to docx file
     */
    public function extract(string $filePath, int|string $importId): string
    {
        return implode("\n", array_map(function ($block) {
            $text = $block['text'];
            foreach (array_reverse($block['bold_ranges']) as $range) {
                $text = substr_replace($text, '**', $range['start'] + $range['length'], 0);
                $text = substr_replace($text, '**', $range['start'], 0);
            }

            return $text;
        }, $this->extractBlocks($filePath, $importId)));
    }

    public function extractBlocks(string $filePath, int|string $importId): array
    {
        $zip = new ZipArchive;
        if ($zip->open($filePath) !== true) {
            throw new \RuntimeException('Không thể mở file .docx. File có thể bị hỏng hoặc sai định dạng.');
        }

        try {
            $xmlContent = $zip->getFromName('word/document.xml');
            if (! $xmlContent) {
                throw new \RuntimeException('File .docx không chứa word/document.xml hợp lệ.');
            }
            $dom = $this->loadXml($xmlContent, 'word/document.xml');
            $imageMap = $this->extractImages($zip, $importId);
            $stylesXml = $zip->getFromName('word/styles.xml');
            $styles = $stylesXml ? $this->loadXml($stylesXml, 'word/styles.xml') : null;

            return $this->parseDocument($dom, $imageMap, $styles);
        } finally {
            $zip->close();
        }
    }

    private function loadXml(string $xml, string $part): \DOMDocument
    {
        $previous = libxml_use_internal_errors(true);
        try {
            $dom = new \DOMDocument;
            if (! $dom->loadXML($xml, LIBXML_NONET)) {
                throw new \RuntimeException('Cấu trúc XML không hợp lệ trong DOCX: '.$part.'.');
            }

            return $dom;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }
    }

    private function extractImages(ZipArchive $zip, int|string $importId): array
    {
        $imageMap = []; // rId => public_url
        $relsXml = $zip->getFromName('word/_rels/document.xml.rels');

        if ($relsXml) {
            $sxml = simplexml_import_dom($this->loadXml($relsXml, 'word/_rels/document.xml.rels'));
            if ($sxml) {
                foreach ($sxml->Relationship as $rel) {
                    $id = (string) $rel['Id'];
                    $target = (string) $rel['Target'];
                    $type = (string) $rel['Type'];

                    if (str_contains($type, '/image')) {
                        // Target is typically like "media/image1.png"
                        $zipEntry = 'word/'.ltrim($target, '/');
                        $imageBytes = $zip->getFromName($zipEntry);
                        if ($imageBytes !== false) {
                            $ext = pathinfo($target, PATHINFO_EXTENSION) ?: 'png';
                            $fileName = "img_{$id}.".$ext;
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

    private function parseDocument(\DOMDocument $dom, array $imageMap, ?\DOMDocument $styles): array
    {
        $xpath = new \DOMXPath($dom);
        $xpath->registerNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');
        $xpath->registerNamespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
        $xpath->registerNamespace('r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships');
        $xpath->registerNamespace('m', 'http://schemas.openxmlformats.org/officeDocument/2006/math');

        $body = $xpath->query('/w:document/w:body')->item(0);
        if (! $body) {
            throw new \RuntimeException('DOCX không có phần thân tài liệu word/document.xml hợp lệ.');
        }
        $styleMap = [];
        $defaultBold = false;
        if ($styles) {
            $styleXpath = new \DOMXPath($styles);
            $styleXpath->registerNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');
            $defaultBold = $this->boldValue($styleXpath->query('//w:docDefaults/w:rPrDefault/w:rPr/w:b')->item(0)) ?? false;
            foreach ($styleXpath->query('//w:style') as $style) {
                $styleMap[$style->getAttribute('w:styleId')] = [
                    'bold' => $this->boldValue($styleXpath->query('w:rPr/w:b', $style)->item(0)),
                    'parent' => $styleXpath->query('w:basedOn', $style)->item(0)?->getAttribute('w:val'),
                ];
            }
        }
        $output = [];
        $this->walkBlocks($body, $xpath, $imageMap, $styleMap, $defaultBold, $output);

        return $output;
    }

    private function boldValue(?\DOMNode $node): ?bool
    {
        return $node instanceof \DOMElement
            ? ! in_array(strtolower($node->getAttribute('w:val')), ['0', 'false', 'off'], true)
            : null;
    }

    private function styleBold(?string $id, array $styles): ?bool
    {
        $seen = [];
        while ($id && isset($styles[$id]) && ! isset($seen[$id])) {
            $seen[$id] = true;
            if ($styles[$id]['bold'] !== null) {
                return $styles[$id]['bold'];
            }
            $id = $styles[$id]['parent'];
        }

        return null;
    }

    private function walkBlocks(\DOMNode $node, \DOMXPath $xpath, array $imageMap, array $styles, bool $defaultBold, array &$output): void
    {
        foreach ($node->childNodes as $child) {
            if ($child->namespaceURI === 'http://schemas.openxmlformats.org/wordprocessingml/2006/main' && $child->localName === 'p') {
                $block = $this->paragraph($child, $xpath, $imageMap, $styles, $defaultBold);
                $cell = $xpath->query('ancestor::w:tc[1]', $child)->item(0);
                if ($cell) {
                    $row = $cell->parentNode;
                    $cells = iterator_to_array($xpath->query('./w:tc', $row));
                    $block['table'] = [
                        'id' => $row->parentNode->getNodePath(),
                        'row' => $row->getNodePath(),
                        'cell' => array_search($cell, $cells, true),
                        'cell_count' => count($cells),
                    ];
                }
                $output[] = $block;
            } else {
                // Tables, rows, cells and content controls retain document order.
                $this->walkBlocks($child, $xpath, $imageMap, $styles, $defaultBold, $output);
            }
        }
    }

    private function paragraph(\DOMNode $p, \DOMXPath $xpath, array $imageMap, array $styles, bool $defaultBold): array
    {
        $lineContent = '';
        $boldRanges = [];
        $paragraphStyle = $xpath->query('w:pPr/w:pStyle', $p)->item(0)?->getAttribute('w:val');

        $runs = $xpath->query('.//w:r | .//m:oMath[not(ancestor::m:oMath)]', $p);
        foreach ($runs as $r) {
            if (! $xpath->query('ancestor::w:p[1]', $r)->item(0)->isSameNode($p)) {
                continue;
            }
            if ($r->localName === 'oMath') {
                $lineContent .= OmmlToLatexConverter::convert($r, $xpath);

                continue;
            }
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
                if (! empty($val) && ! in_array($val, ['000000', 'auto', '333333'], true)) {
                    $isCorrectSignal = true;
                }
            }

            $highlight = $xpath->query('.//w:rPr/w:highlight', $r);
            if ($highlight->length > 0 && ($highlight->item(0)->getAttribute('w:val') !== 'none')) {
                $isCorrectSignal = true;
            }

            $runText = '';
            foreach ($xpath->query('.//w:t|.//w:tab|.//w:br|.//w:cr|.//a:blip', $r) as $part) {
                if ($part->localName === 't') {
                    $runText .= $part->nodeValue;
                } elseif ($part->localName === 'tab') {
                    $runText .= "\t";
                } elseif (in_array($part->localName, ['br', 'cr'], true)) {
                    $runText .= "\n";
                } else {
                    $rId = $part->getAttribute('r:embed');
                    if (isset($imageMap[$rId])) {
                        $runText .= ' <img src="'.htmlspecialchars($imageMap[$rId]).'" alt="question-image" style="max-width:100%;height:auto;" /> ';
                    }
                }
            }

            if ($isCorrectSignal && ! empty(trim($runText))) {
                $lineContent .= '[[CORRECT]]';
            }
            $runStyle = $xpath->query('w:rPr/w:rStyle', $r)->item(0)?->getAttribute('w:val');
            $isBold = $this->boldValue($xpath->query('w:rPr/w:b', $r)->item(0))
                ?? $this->styleBold($runStyle, $styles)
                ?? $this->styleBold($paragraphStyle, $styles)
                ?? $defaultBold;
            if ($isBold && $runText !== '') {
                $boldRanges[] = ['start' => strlen($lineContent), 'length' => strlen($runText)];
            }
            $lineContent .= $runText;
        }

        [$lineContent, $boldRanges] = $this->relocateLeadingHeadingImages($lineContent, $boldRanges);

        return ['text' => $lineContent, 'source_page' => null, 'bold_ranges' => $boldRanges];
    }

    /**
     * Move floating images anchored at the start of a question heading paragraph after the heading text
     * so the heading remains recognizable at the start of the line.
     */
    private function relocateLeadingHeadingImages(string $lineContent, array $boldRanges): array
    {
        if (! preg_match('/^(?<leading>(?:[\t ]*<img\b[^>]*>[\t ]*)+)(?<rest>.+)$/isu', $lineContent, $matches)) {
            return [$lineContent, $boldRanges];
        }

        $trimmedRest = ltrim($matches['rest']);
        if (! preg_match('/^(?:(?:Câu|Cau|Question)\s*\d+\s*(?:[.:)\-–—]|$)|\d+\s*[.)]\s*\S)/iu', $trimmedRest)) {
            return [$lineContent, $boldRanges];
        }

        $shift = strlen($lineContent) - strlen($trimmedRest);
        $cleanRest = rtrim($trimmedRest);
        $maxEnd = $shift + strlen($cleanRest);
        $adjustedBoldRanges = [];
        foreach ($boldRanges as $range) {
            $start = max($range['start'], $shift);
            $end = min($range['start'] + $range['length'], $maxEnd);
            if ($end > $start) {
                $adjustedBoldRanges[] = ['start' => $start - $shift, 'length' => $end - $start];
            }
        }

        return [$cleanRest."\n".trim($matches['leading']), $adjustedBoldRanges];
    }
}
