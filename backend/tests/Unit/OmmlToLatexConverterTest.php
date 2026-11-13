<?php

namespace Tests\Unit;

use App\Services\DocumentParser\OmmlToLatexConverter;
use DOMDocument;
use DOMXPath;
use PHPUnit\Framework\TestCase;

class OmmlToLatexConverterTest extends TestCase
{
    private function convert(string $xml): string
    {
        $dom = new DOMDocument;
        $dom->loadXML('<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">'.$xml.'</m:oMath>');
        $xpath = new DOMXPath($dom);
        $xpath->registerNamespace('m', 'http://schemas.openxmlformats.org/officeDocument/2006/math');

        return OmmlToLatexConverter::convert($dom->documentElement, $xpath);
    }

    private function mathRun(string $text): string
    {
        return '<m:r><m:t>'.htmlspecialchars($text, ENT_XML1).'</m:t></m:r>';
    }

    public function test_scripts_and_indexed_roots(): void
    {
        foreach (['sSup' => '{x}^{2}', 'sSub' => '{x}_{1}', 'sSubSup' => '{x}_{1}^{2}'] as $tag => $expected) {
            $xml = '<m:'.$tag.'><m:e>'.$this->mathRun('x').'</m:e>';
            if ($tag !== 'sSup') {
                $xml .= '<m:sub>'.$this->mathRun('1').'</m:sub>';
            }
            if ($tag !== 'sSub') {
                $xml .= '<m:sup>'.$this->mathRun('2').'</m:sup>';
            }
            $this->assertSame('$'.$expected.'$', $this->convert($xml.'</m:'.$tag.'>'));
        }
        $this->assertSame('$\sqrt[3]{x}$', $this->convert('<m:rad><m:deg>'.$this->mathRun('3').'</m:deg><m:e>'.$this->mathRun('x').'</m:e></m:rad>'));
    }

    public function test_nested_fraction_function_and_delimiters(): void
    {
        $function = '<m:func><m:fName>'.$this->mathRun('sin').'</m:fName><m:e>'.$this->mathRun('x').'</m:e></m:func>';
        $fraction = '<m:f><m:num>'.$function.'</m:num><m:den>'.$this->mathRun('2').'</m:den></m:f>';
        $this->assertSame('$\left\{\frac{\operatorname{sin} x}{2}\right\}$', $this->convert('<m:d><m:dPr><m:begChr m:val="{"/><m:endChr m:val="}"/></m:dPr><m:e>'.$fraction.'</m:e></m:d>'));
        $this->assertSame('$\left(x\right.$', $this->convert('<m:d><m:dPr><m:endChr m:val=""/></m:dPr><m:e>'.$this->mathRun('x').'</m:e></m:d>'));
    }

    public function test_unicode_symbols_escaping_and_empty_math(): void
    {
        $converted = $this->convert($this->mathRun('α≤π×∞∈Ω'));
        foreach (['\alpha', '\le', '\pi', '\times', '\infty', '\in ', '\Omega'] as $symbol) {
            $this->assertStringContainsString($symbol, $converted);
        }
        $this->assertSame('$\{x\}\&50\%$', $this->convert($this->mathRun('{x}&50%')));
        $this->assertSame('', $this->convert('<m:r/>'));
    }
}
