<?php

namespace App\Services\DocumentParser;

use Illuminate\Container\Container;
use RuntimeException;

class QuestionTextParser
{
    public const DEFAULT_QUESTION_PATTERNS = [
        'vietnamese' => ['pattern' => '/^(?:Câu|Cau)\s*(?<number>\d+)\s*[.:)]\s*(?<content>.*)$/iu', 'requires_options' => false],
        'english' => ['pattern' => '/^Question\s*(?<number>\d+)\s*[.:)]\s*(?<content>.*)$/iu', 'requires_options' => false],
        'numbered' => ['pattern' => '/^(?<number>\d+)\s*[.)]\s*(?<content>[^\d].*|)$/u', 'requires_options' => true],
    ];

    private const OPTION_PATTERN = '/(?<!\S)(?<marker>(?:\[\[CORRECT\]\]|\*(?!\*))*)(?<label>[A-D])[.)][\t ]*/u';

    public function __construct(private ?array $questionPatterns = null) {}

    public function parse(string $rawText): array
    {
        return $this->parseBlocks([['text' => $rawText, 'source_page' => null]]);
    }

    /** Blocks follow reading order; bold_ranges use byte offsets into text. */
    public function parseBlocks(array $blocks): array
    {
        $text = '';
        $boldMask = '';
        $sourceBlocks = [];
        $bold = false;
        foreach ($blocks as $block) {
            $annotated = $block['text'];
            $ranges = $block['bold_ranges'] ?? [];
            usort($ranges, fn ($a, $b) => $b['start'] <=> $a['start']);
            foreach ($ranges as $range) {
                $end = $range['start'] + $range['length'];
                $annotated = substr_replace($annotated, '**', $end, 0);
                $annotated = substr_replace($annotated, '**', $range['start'], 0);
            }
            $annotated = str_replace(["\r\n", "\r", "\xC2\xA0", "\xE2\x80\xAF"], ["\n", "\n", ' ', ' '], $annotated);
            $start = strlen($text);
            foreach (preg_split('/(\*\*)/', $annotated, -1, PREG_SPLIT_DELIM_CAPTURE) as $part) {
                if ($part === '**') {
                    $bold = ! $bold;
                } else {
                    $text .= $part;
                    $boldMask .= str_repeat($bold ? '1' : '0', strlen($part));
                }
            }
            $sourceBlocks[] = ['start' => $start, 'end' => strlen($text), 'page' => $block['source_page'] ?? null];
            $text .= "\n";
            $boldMask .= '0';
        }

        [$body, $answerKeys] = $this->extractAnswerKeySection($text);
        $lines = preg_split('/\n/', $body, -1, PREG_SPLIT_OFFSET_CAPTURE);
        $headings = [];
        foreach ($lines as $index => [$line, $offset]) {
            $heading = $this->heading(ltrim($line));
            if ($heading === null || ($heading['requires_options'] && ! $this->hasFollowingOptions($lines, $index))) {
                continue;
            }
            if ($heading['requires_options'] && $headings !== []) {
                $previousStart = $headings[array_key_last($headings)]['content_start'];
                if (! preg_match(self::OPTION_PATTERN, substr($body, $previousStart, $offset - $previousStart))) {
                    continue;
                }
            }
            $leadingBytes = strlen($line) - strlen(ltrim($line));
            $headings[] = [
                'start' => $offset,
                'content_start' => $offset + $leadingBytes + $heading['content_offset'],
                'number' => $heading['number'],
                'source_page' => $this->sourcePage($sourceBlocks, $offset + $leadingBytes),
            ];
        }
        if ($headings === []) {
            throw new RuntimeException(trim($text) === ''
                ? 'Tài liệu không có nội dung văn bản để nhận diện câu hỏi.'
                : 'Không nhận diện được câu hỏi. Hãy dùng tiêu đề Câu 1., Câu 1:, 1. hoặc Question 1: và các phương án A, B, C, D.');
        }

        $questions = [];
        foreach ($headings as $index => $heading) {
            $start = $heading['content_start'];
            $length = ($headings[$index + 1]['start'] ?? strlen($body)) - $start;
            $question = $this->parseQuestionBlock(substr($body, $start, $length), substr($boldMask, $start, $length), $heading, $answerKeys);
            $question['temp_id'] = 'q_'.($index + 1);
            $questions[] = $question;
        }

        return $questions;
    }

    private function heading(string $line): ?array
    {
        $patterns = $this->questionPatterns;
        if ($patterns === null) {
            $patterns = Container::getInstance()->bound('config')
                ? config('document_parser.question_patterns', self::DEFAULT_QUESTION_PATTERNS)
                : self::DEFAULT_QUESTION_PATTERNS;
        }
        foreach ($patterns as $name => $definition) {
            set_error_handler(static fn () => true);
            try {
                $matched = preg_match($definition['pattern'], $line, $matches, PREG_OFFSET_CAPTURE);
            } finally {
                restore_error_handler();
            }
            if ($matched === false) {
                throw new RuntimeException('Cấu hình mẫu nhận diện câu hỏi không hợp lệ: '.$name.'.');
            }
            if ($matched === 1) {
                if (! isset($matches['number'], $matches['content'])) {
                    throw new RuntimeException('Mẫu '.$name.' phải khai báo nhóm number và content.');
                }

                return ['number' => (int) $matches['number'][0], 'content_offset' => $matches['content'][1], 'requires_options' => $definition['requires_options'] ?? false];
            }
        }

        return null;
    }

    private function hasFollowingOptions(array $lines, int $index): bool
    {
        $heading = $this->heading(ltrim($lines[$index][0]));
        $following = substr(ltrim($lines[$index][0]), $heading['content_offset']);
        for ($i = $index + 1; $i < count($lines); $i++) {
            $line = trim($lines[$i][0]);
            if ($this->heading($line) !== null || preg_match('/^(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)/iu', $line)) {
                break;
            }
            $following .= "\n".$line;
        }
        preg_match_all(self::OPTION_PATTERN, $following, $matches);

        return in_array('A', $matches['label'], true) && in_array('B', $matches['label'], true);
    }

    private function sourcePage(array $blocks, int $offset): ?int
    {
        foreach ($blocks as $block) {
            if ($offset >= $block['start'] && $offset < $block['end']) {
                return $block['page'];
            }
        }

        return null;
    }

    private function extractAnswerKeySection(string $text): array
    {
        $keys = [];
        if (preg_match('/(?:-{2,}\s*HẾT\s*-{2,}|BẢNG\s*ĐÁP\s*ÁN|ĐÁP\s*ÁN\s*CHI\s*TIẾT|ĐÁP\s*ÁN\s*TRẮC\s*NGHIỆM)(.*)$/isu', $text, $section, PREG_OFFSET_CAPTURE)) {
            preg_match_all('/(\d+)\s*[.:\-]?\s*([A-F])\b/u', $section[1][0], $pairs, PREG_SET_ORDER);
            foreach ($pairs as $pair) {
                $keys[(int) $pair[1]][] = $pair[2];
            }

            return [substr($text, 0, $section[0][1]), $keys];
        }

        return [$text, $keys];
    }

    private function parseQuestionBlock(string $raw, string $boldMask, array $heading, array $answerKeys): array
    {
        $number = $heading['number'];
        $correctLabels = $answerKeys[$number] ?? [];
        $inlinePattern = '/\[?\s*(?:Đáp\s*án|ĐA)\s*[:\-]\s*([A-F])\s*\]?/iu';
        preg_match_all($inlinePattern, $raw, $inline);
        $correctLabels = array_merge($correctLabels, $inline[1]);
        // Preserve byte positions for bold ranges when hiding inline keys.
        $raw = preg_replace_callback($inlinePattern, fn ($m) => str_repeat(' ', strlen($m[0])), $raw);
        $explanation = null;
        if (preg_match('/(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)\s*[:.]?\s*(.*)$/isu', $raw, $explanationMatch, PREG_OFFSET_CAPTURE)) {
            $explanation = $this->clean($explanationMatch[1][0]);
            $raw = substr($raw, 0, $explanationMatch[0][1]);
        }

        preg_match_all(self::OPTION_PATTERN, $raw, $matches, PREG_SET_ORDER | PREG_OFFSET_CAPTURE);
        $content = $this->clean(substr($raw, 0, $matches[0][0][1] ?? strlen($raw)));
        $options = [];
        foreach ($matches as $index => $match) {
            $start = $match[0][1] + strlen($match[0][0]);
            $end = $matches[$index + 1][0][1] ?? strlen($raw);
            $optionText = substr($raw, $start, $end - $start);
            $label = $match['label'][0];
            $labelStart = $match['label'][1];
            $fullyBold = true;
            $hasVisibleContent = false;
            for ($i = $labelStart; $i < $end; $i++) {
                if (! ctype_space($raw[$i])) {
                    $hasVisibleContent = true;
                    if (($boldMask[$i] ?? '0') !== '1') {
                        $fullyBold = false;
                        break;
                    }
                }
            }
            if ($match['marker'][0] !== '' || str_contains($optionText, '[[CORRECT]]') || ($fullyBold && $hasVisibleContent)) {
                $correctLabels[] = $label;
            }
            $options[] = ['label' => $label, 'content' => $this->clean($optionText), 'is_correct' => false];
        }
        $correctLabels = array_values(array_unique($correctLabels));
        foreach ($options as &$option) {
            $option['is_correct'] = in_array($option['label'], $correctLabels, true);
        }
        unset($option);

        $errors = [];
        if ($content === '') {
            $errors[] = 'Nội dung câu hỏi bị trống.';
        }
        $labels = array_column($options, 'label');
        $missing = array_diff(['A', 'B', 'C', 'D'], $labels);
        if ($missing !== []) {
            $errors[] = 'Thiếu phương án: '.implode(', ', $missing).'.';
        }
        foreach (array_count_values($labels) as $label => $count) {
            if ($count > 1) {
                $errors[] = 'Nhãn phương án '.$label.' bị trùng ('.$count.' lần).';
            }
        }
        foreach ($options as $option) {
            if ($option['content'] === '') {
                $errors[] = 'Nội dung phương án '.$option['label'].' bị trống.';
            }
        }
        if ($correctLabels === []) {
            $errors[] = 'Chưa xác định được đáp án đúng.';
        } elseif (count($correctLabels) > 1) {
            $errors[] = 'Đáp án đúng xung đột hoặc có nhiều phương án được đánh dấu: '.implode(', ', $correctLabels).'.';
        }
        $answerKeyErrors = array_values(array_map(fn ($label) => 'Đáp án đúng '.$label.' không có trong danh sách phương án.', array_diff($correctLabels, $labels)));
        $errors = array_merge($errors, $answerKeyErrors);

        return [
            'question_number' => $number,
            'source_page' => $heading['source_page'],
            'content' => $content,
            'difficulty' => 'remember',
            'explanation' => $explanation,
            'options' => $options,
            'has_error' => $errors !== [],
            'errors' => $errors,
            'answer_key_errors' => $answerKeyErrors,
        ];
    }

    private function clean(string $text): string
    {
        return trim(str_replace('[[CORRECT]]', '', $text));
    }
}
