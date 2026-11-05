<?php

namespace App\Services\DocumentParser;

class QuestionTextParser
{
    /**
     * Parse raw text content into an array of draft questions.
     *
     * @param string $rawText
     * @return array
     */
    public function parse(string $rawText): array
    {
        // 1. Separate body and answer key table if present at the end
        [$bodyText, $answerKeyMap] = $this->extractAnswerKeySection($rawText);

        // 2. Split body into question blocks using regex for Question prefixes
        // Matches "Câu 1:", "Câu 1.", "Question 1:", "Cau 1:" at line start
        $lines = preg_split('/\r\n|\r|\n/', $bodyText);

        $blocks = [];
        $currentBlock = null;

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if (empty($trimmed)) {
                if ($currentBlock !== null) {
                    $currentBlock['lines'][] = '';
                }
                continue;
            }

            if (preg_match('/^(?:Câu|Question|Cau)\s*(\d+)[\s.:)]\s*(.*)$/iu', $trimmed, $matches)) {
                if ($currentBlock !== null) {
                    $blocks[] = $currentBlock;
                }
                $currentBlock = [
                    'number' => (int) $matches[1],
                    'lines' => [$matches[2]],
                ];
            } else {
                if ($currentBlock !== null) {
                    $currentBlock['lines'][] = $line;
                }
            }
        }

        if ($currentBlock !== null) {
            $blocks[] = $currentBlock;
        }

        // 3. Process each block to extract question content, options, explanation, correct answer
        $draftQuestions = [];

        foreach ($blocks as $idx => $block) {
            $parsed = $this->parseQuestionBlock($block, $answerKeyMap);
            $parsed['temp_id'] = 'q_' . ($idx + 1);
            $draftQuestions[] = $parsed;
        }

        return $draftQuestions;
    }

    /**
     * Separate answer key section if exists at bottom.
     */
    private function extractAnswerKeySection(string $text): array
    {
        $answerKeyMap = [];
        $body = $text;

        // Check for delimiter like "--- HẾT ---", "BẢNG ĐÁP ÁN", "ĐÁP ÁN"
        if (preg_match('/(?:-{2,}\s*HẾT\s*-{2,}|BẢNG\s*ĐÁP\s*ÁN|ĐÁP\s*ÁN\s*CHI\s*TIẾT|ĐÁP\s*ÁN\s*TRẮC\s*NGHIỆM)(.*)$/is', $text, $matches)) {
            $keySection = $matches[1];
            // Match "1.A", "1A", "1:A", "1-A", "1. A"
            if (preg_match_all('/(\d+)\s*[\s.:\-]?\s*([A-F])\b/u', $keySection, $pairs, PREG_SET_ORDER)) {
                foreach ($pairs as $pair) {
                    $qNum = (int) $pair[1];
                    $ans = strtoupper($pair[2]);
                    $answerKeyMap[$qNum] = $ans;
                }
            }
            // Cut body before delimiter
            $pos = strpos($text, $matches[0]);
            if ($pos !== false) {
                $body = substr($text, 0, $pos);
            }
        }

        return [$body, $answerKeyMap];
    }

    /**
     * Parse single question block.
     */
    private function parseQuestionBlock(array $block, array $answerKeyMap): array
    {
        $qNumber = $block['number'];
        $rawContent = implode("\n", $block['lines']);

        // Check for inline answer like "[Đáp án: A]" or "Đáp án: B"
        $inlineCorrect = null;
        if (preg_match('/\[?\s*(?:Đáp\s*án|ĐA)\s*[:\-]\s*([A-F])\s*\]?/iu', $rawContent, $ansMatch)) {
            $inlineCorrect = strtoupper($ansMatch[1]);
            // Remove inline answer line from content
            $rawContent = preg_replace('/\[?\s*(?:Đáp\s*án|ĐA)\s*[:\-]\s*([A-F])\s*\]?/iu', '', $rawContent);
        }

        // Check for Explanation section like "Lời giải:", "Giải thích:", "Hướng dẫn giải:"
        $explanation = null;
        if (preg_match('/(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)\s*[:.]?\s*(.*)$/isu', $rawContent, $expMatch)) {
            $explanation = trim($expMatch[1]);
            $rawContent = preg_replace('/(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)\s*[:.]?\s*.*$/isu', '', $rawContent);
        }

        // Now split options: A. B. C. D.
        // We look for patterns like (*?)([A-D])[.)]
        $optionPattern = '/(?:^|\s)(\*?\[?\[?CORRECT\]?\]?|\*)?([A-D])[.)]\s+/u';

        // Find all matches of option labels and their offsets
        preg_match_all($optionPattern, $rawContent, $matches, PREG_OFFSET_CAPTURE);

        $questionText = '';
        $options = [];
        $detectedCorrect = $inlineCorrect;

        if (!empty($matches[0])) {
            $firstOptionOffset = $matches[0][0][1];
            $questionText = trim(substr($rawContent, 0, $firstOptionOffset));

            $count = count($matches[0]);
            for ($i = 0; $i < $count; $i++) {
                $marker = $matches[1][$i][0];
                $label = strtoupper($matches[2][$i][0]);
                $startPos = $matches[0][$i][1] + strlen($matches[0][$i][0]);

                if ($i + 1 < $count) {
                    $endPos = $matches[0][$i + 1][1];
                    $optText = substr($rawContent, $startPos, $endPos - $startPos);
                } else {
                    $optText = substr($rawContent, $startPos);
                }

                $optText = trim($optText);

                // Check if marker indicates correct answer
                $isCorrect = false;
                if (!empty($marker) && (str_contains($marker, '*') || str_contains($marker, 'CORRECT'))) {
                    $isCorrect = true;
                    $detectedCorrect = $label;
                }

                // Clean [[CORRECT]] if inside option text
                if (str_contains($optText, '[[CORRECT]]')) {
                    $isCorrect = true;
                    $detectedCorrect = $label;
                    $optText = str_replace('[[CORRECT]]', '', $optText);
                }

                $options[] = [
                    'label' => $label,
                    'content' => trim($optText),
                    'is_correct' => $isCorrect,
                ];
            }
        } else {
            $questionText = trim($rawContent);
        }

        // If not detected via * or [[CORRECT]], check answer key map from bottom table
        if (!$detectedCorrect && isset($answerKeyMap[$qNumber])) {
            $detectedCorrect = $answerKeyMap[$qNumber];
        }

        // Mark correct option
        if ($detectedCorrect) {
            foreach ($options as &$opt) {
                if ($opt['label'] === $detectedCorrect) {
                    $opt['is_correct'] = true;
                }
            }
            unset($opt);
        }

        // Validate syntax and gather errors
        $errors = [];
        if (empty($questionText)) {
            $errors[] = 'Nội dung câu hỏi bị trống.';
        }
        if (count($options) < 4) {
            $errors[] = 'Chỉ nhận diện được ' . count($options) . '/4 phương án (cần đủ A, B, C, D).';
        }
        $correctCount = count(array_filter($options, fn ($o) => $o['is_correct']));
        if ($correctCount === 0) {
            $errors[] = 'Chưa xác định được đáp án đúng.';
        } elseif ($correctCount > 1) {
            $errors[] = 'Có nhiều hơn 1 đáp án được đánh dấu là đúng (' . $correctCount . ').';
        }

        return [
            'question_number' => $qNumber,
            'content' => $questionText,
            'difficulty' => 'remember', // default difficulty for teacher to adjust
            'explanation' => $explanation,
            'options' => $options,
            'has_error' => !empty($errors),
            'errors' => $errors,
        ];
    }
}

