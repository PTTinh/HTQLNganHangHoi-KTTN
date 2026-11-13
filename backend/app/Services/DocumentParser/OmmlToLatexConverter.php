<?php

namespace App\Services\DocumentParser;

use DOMElement;
use DOMNode;
use DOMXPath;

class OmmlToLatexConverter
{
    public static function convert(DOMElement $mathNode, DOMXPath $xpath): string
    {
        $latex = self::parseNode($mathNode, $xpath);
        $trimmed = trim($latex);

        return $trimmed !== '' ? '$'.$trimmed.'$' : '';
    }

    private static function parseNode(DOMNode $node, DOMXPath $xpath): string
    {
        $out = '';
        foreach ($node->childNodes as $child) {
            if (! ($child instanceof DOMElement)) {
                continue;
            }

            $name = $child->localName;

            switch ($name) {
                case 'oMathPara':
                case 'oMath':
                    $out .= self::parseNode($child, $xpath);
                    break;

                case 'r':
                    foreach ($xpath->query('.//m:t', $child) as $t) {
                        $out .= self::escapeMathSymbols($t->textContent);
                    }
                    break;

                case 'f': // Fraction: m:num / m:den
                    $numNode = $xpath->query('./m:num', $child)->item(0);
                    $denNode = $xpath->query('./m:den', $child)->item(0);
                    $num = $numNode ? self::parseNode($numNode, $xpath) : '';
                    $den = $denNode ? self::parseNode($denNode, $xpath) : '';
                    $out .= '\frac{'.trim($num).'}{'.trim($den).'}';
                    break;

                case 'sSup': // Superscript: m:e / m:sup
                    $eNode = $xpath->query('./m:e', $child)->item(0);
                    $supNode = $xpath->query('./m:sup', $child)->item(0);
                    $e = $eNode ? self::parseNode($eNode, $xpath) : '';
                    $sup = $supNode ? self::parseNode($supNode, $xpath) : '';
                    $out .= '{'.trim($e).'}^{'.trim($sup).'}';
                    break;

                case 'sSub': // Subscript: m:e / m:sub
                    $eNode = $xpath->query('./m:e', $child)->item(0);
                    $subNode = $xpath->query('./m:sub', $child)->item(0);
                    $e = $eNode ? self::parseNode($eNode, $xpath) : '';
                    $sub = $subNode ? self::parseNode($subNode, $xpath) : '';
                    $out .= '{'.trim($e).'}_{'.trim($sub).'}';
                    break;

                case 'sSubSup': // Sub-Superscript: m:e / m:sub / m:sup
                    $eNode = $xpath->query('./m:e', $child)->item(0);
                    $subNode = $xpath->query('./m:sub', $child)->item(0);
                    $supNode = $xpath->query('./m:sup', $child)->item(0);
                    $e = $eNode ? self::parseNode($eNode, $xpath) : '';
                    $sub = $subNode ? self::parseNode($subNode, $xpath) : '';
                    $sup = $supNode ? self::parseNode($supNode, $xpath) : '';
                    $out .= '{'.trim($e).'}_{'.trim($sub).'}^{'.trim($sup).'}';
                    break;

                case 'rad': // Radical / Root: m:radPr/m:deg, m:e
                    $eNode = $xpath->query('./m:e', $child)->item(0);
                    $degNode = $xpath->query('./m:deg', $child)->item(0);
                    $deg = $degNode ? trim(self::parseNode($degNode, $xpath)) : '';
                    $e = $eNode ? self::parseNode($eNode, $xpath) : '';
                    if ($deg !== '') {
                        $out .= '\sqrt['.$deg.']{'.trim($e).'}';
                    } else {
                        $out .= '\sqrt{'.trim($e).'}';
                    }
                    break;

                case 'd': // Delimiters / Brackets: m:dPr/m:begChr, m:dPr/m:endChr, m:e
                    $beg = '(';
                    $end = ')';
                    $begNode = $xpath->query('./m:dPr/m:begChr/@m:val', $child)->item(0);
                    $endNode = $xpath->query('./m:dPr/m:endChr/@m:val', $child)->item(0);
                    if ($begNode) {
                        $beg = $begNode->nodeValue;
                    }
                    if ($endNode) {
                        $end = $endNode->nodeValue;
                    }
                    $eNode = $xpath->query('./m:e', $child)->item(0);
                    $content = $eNode ? self::parseNode($eNode, $xpath) : '';
                    $delimiters = ['{' => '\{', '}' => '\}', '' => '.', '‖' => '\Vert ', '⟨' => '\langle ', '⟩' => '\rangle '];
                    $out .= '\left'.($delimiters[$beg] ?? $beg).trim($content).'\right'.($delimiters[$end] ?? $end);
                    break;

                case 'func':
                    $nameNode = $xpath->query('./m:fName', $child)->item(0);
                    $argumentNode = $xpath->query('./m:e', $child)->item(0);
                    $function = $nameNode ? self::parseNode($nameNode, $xpath) : '';
                    $argument = $argumentNode ? self::parseNode($argumentNode, $xpath) : '';
                    $out .= '\operatorname{'.trim($function).'} '.trim($argument);
                    break;

                case 't':
                    $out .= self::escapeMathSymbols($child->textContent);
                    break;

                default:
                    $out .= self::parseNode($child, $xpath);
                    break;
            }
        }

        return $out;
    }

    private static function escapeMathSymbols(string $text): string
    {
        $map = [
            '\\' => '\backslash ',
            '{' => '\{',
            '}' => '\}',
            '%' => '\%',
            '&' => '\&',
            '#' => '\#',
            '$' => '\$',
            '_' => '\_',
            '±' => ' \pm ',
            '×' => ' \times ',
            '÷' => ' \div ',
            '≤' => ' \le ',
            '≥' => ' \ge ',
            '≠' => ' \neq ',
            '≈' => ' \approx ',
            '∞' => ' \infty ',
            'π' => ' \pi ',
            'α' => ' \alpha ',
            'β' => ' \beta ',
            'γ' => ' \gamma ',
            'θ' => ' \theta ',
            'λ' => ' \lambda ',
            'μ' => ' \mu ',
            'Δ' => ' \Delta ',
            'Ω' => ' \Omega ',
            '∑' => ' \sum ',
            '∏' => ' \prod ',
            '∫' => ' \int ',
            '→' => ' \rightarrow ',
            '⇒' => ' \Rightarrow ',
            '∈' => ' \in ',
            '∉' => ' \notin ',
            '⊂' => ' \subset ',
            '∪' => ' \cup ',
            '∩' => ' \cap ',
        ];

        return strtr($text, $map);
    }
}
