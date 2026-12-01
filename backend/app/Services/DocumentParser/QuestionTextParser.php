<?php

namespace App\Services\DocumentParser;

use Illuminate\Container\Container;
use RuntimeException;

class QuestionTextParser
{
    public const DEFAULT_QUESTION_PATTERNS = [
        'vietnamese' => ['pattern' => '/^(?:Câu|Cau)\s*(?<number>\d+)\s*(?:[.:)\-–—]\s*|$)(?<content>.*)$/iu', 'requires_options' => false],
        'english' => ['pattern' => '/^Question\s*(?<number>\d+)\s*(?:[.:)\-–—]\s*|$)(?<content>.*)$/iu', 'requires_options' => false],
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
        [$blocks, $tableKeys] = $this->extractTableKeys($blocks);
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
        foreach ($tableKeys as $number => $values) {
            $answerKeys[$number] = array_merge($answerKeys[$number] ?? [], $values);
        }
        $lines = preg_split('/\n/', $body, -1, PREG_SPLIT_OFFSET_CAPTURE);
        $headings = [];
        foreach ($lines as $index => [$line, $offset]) {
            [$headingCandidate, $leadingBytes, $leadingImages] = $this->stripLeadingLineImages($line);
            $heading = $this->heading($headingCandidate);
            if ($heading === null || ($heading['requires_options'] && ! $this->hasFollowingOptions($lines, $index, $headingCandidate))) {
                continue;
            }
            if ($heading['requires_options'] && $headings !== []) {
                $previousHeading = $headings[array_key_last($headings)];
                $previousStart = $previousHeading['content_start'];
                $previousBody = substr($body, $previousStart, $offset - $previousStart);
                if (! preg_match(self::OPTION_PATTERN, $previousBody)
                    || (! $previousHeading['requires_options'] && preg_match('/(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)\s*[:.]?/iu', $previousBody))) {
                    continue;
                }
            }
            $headings[] = [
                'start' => $offset,
                'content_start' => $offset + $leadingBytes + $heading['content_offset'],
                'number' => $heading['number'],
                'requires_options' => $heading['requires_options'],
                'source_page' => $this->sourcePage($sourceBlocks, $offset + $leadingBytes),
                'leading_images' => $leadingImages,
            ];
        }
        if ($headings === []) {
            throw new RuntimeException(trim($text) === ''
                ? 'Tài liệu không có nội dung văn bản để nhận diện câu hỏi.'
                : 'Không nhận diện được câu hỏi. Hãy dùng tiêu đề Câu 1., Câu 1:, 1. hoặc Question 1: và các phương án A, B, C, D.');
        }

        $questions = [];
        $numbers = array_count_values(array_column($headings, 'number'));
        $carryPrefix = '';
        foreach ($headings as $index => $heading) {
            $heading['duplicate_number'] = $numbers[$heading['number']] > 1;
            $start = $heading['content_start'];
            $length = ($headings[$index + 1]['start'] ?? strlen($body)) - $start;
            $rawBlock = substr($body, $start, $length);
            $rawBoldMask = substr($boldMask, $start, $length);

            $nextCarryPrefix = '';
            if ($index + 1 < count($headings)) {
                [$rawBlock, $rawBoldMask, $nextCarryPrefix] = $this->detachTrailingNextQuestionPrefix($rawBlock, $rawBoldMask);
            }

            $question = $this->parseQuestionBlock($rawBlock, $rawBoldMask, $heading, $answerKeys, $carryPrefix);
            $question['temp_id'] = 'q_'.($index + 1);
            $questions[] = $question;
            $carryPrefix = $nextCarryPrefix;
        }

        return $questions;
    }

    /**
     * Separate leading <img> tags before a heading so floating images on the heading line
     * do not prevent question detection.
     */
    private function stripLeadingLineImages(string $line): array
    {
        $trimmed = ltrim($line);
        $leadingBytes = strlen($line) - strlen($trimmed);
        if (preg_match('/^(?<images>(?:<img\b[^>]*>[\t ]*)+)(?<rest>.*)$/iu', $trimmed, $matches)) {
            $rest = ltrim($matches['rest']);

            return [$rest, strlen($line) - strlen($rest), trim($matches['images'])];
        }

        return [$trimmed, $leadingBytes, null];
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

    private function hasFollowingOptions(array $lines, int $index, ?string $headingCandidate = null): bool
    {
        $firstLine = $headingCandidate ?? ltrim($lines[$index][0]);
        $heading = $this->heading($firstLine);
        $following = substr($firstLine, $heading['content_offset']);
        for ($i = $index + 1; $i < count($lines); $i++) {
            [$nextCandidate] = $this->stripLeadingLineImages($lines[$i][0]);
            $line = trim($lines[$i][0]);
            if ($this->heading($nextCandidate) !== null || preg_match('/^(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)/iu', $line)) {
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

    /** Keep paragraph blocks intact while removing recognized answer-table rows. */
    private function extractTableKeys(array $blocks): array
    {
        $rows = [];
        foreach ($blocks as $index => $block) {
            if (! isset($block['table'])) {
                continue;
            }
            $table = $block['table'];
            $row = &$rows[$table['row']];
            $row['table'] = $table['id'];
            $row['indices'][] = $index;
            $row['cells'] ??= array_fill(0, $table['cell_count'], '');
            $row['cells'][$table['cell']] .= "\n".$this->clean($block['text']);
            unset($row);
        }

        $keys = [];
        $states = [];
        foreach ($rows as $row) {
            $cells = array_map('trim', $row['cells']);
            $tableId = $row['table'];
            $state = $states[$tableId] ?? [];
            $remove = false;
            if (count($cells) >= 2 && preg_match('/^(?:Câu|Cau|Question)\s*:?$/iu', $cells[0])) {
                if (preg_match('/^(?:Đáp\s*án|Answers?)\s*:?$/iu', $cells[1])) {
                    $states[$tableId] = ['vertical' => true];
                    $remove = true;
                } elseif (count(array_filter(array_slice($cells, 1), 'ctype_digit')) === count($cells) - 1) {
                    $states[$tableId] = ['numbers' => array_map('intval', array_slice($cells, 1))];
                    $remove = true;
                }
            } elseif (isset($state['numbers']) && preg_match('/^(?:Đáp\s*án|Answers?)\s*:?$/iu', $cells[0])) {
                foreach ($state['numbers'] as $i => $number) {
                    $keys[$number][] = mb_strtoupper($cells[$i + 1] ?? '?');
                }
                $states[$tableId] = [];
                $remove = true;
            } elseif (! empty($state['vertical']) && ctype_digit($cells[0])) {
                $keys[(int) $cells[0]][] = mb_strtoupper($cells[1] ?? '?');
                $remove = true;
            }
            if ($remove) {
                foreach ($row['indices'] as $index) {
                    $blocks[$index]['text'] = '';
                    $blocks[$index]['bold_ranges'] = [];
                }
            }
        }
        // A horizontal header without an answer row must never produce a guessed key.
        foreach ($states as $state) {
            foreach ($state['numbers'] ?? [] as $number) {
                $keys[$number][] = '?';
            }
        }

        return [$blocks, $keys];
    }

    private function extractAnswerKeySection(string $text): array
    {
        $keys = [];
        if (preg_match('/^[\t ]*(?:-{2,}\s*HẾT\s*-{2,}|(?:Bảng\s*)?Đáp\s*án(?:\s*(?:chi\s*tiết|trắc\s*nghiệm))?\s*:?|Answer\s*key\s*:?)[\t ]*$/imu', $text, $section, PREG_OFFSET_CAPTURE)) {
            $keyText = substr($text, $section[0][1] + strlen($section[0][0]));
            preg_match_all('/(?:^|[;\s]+)(\d+)[\t ]*[.:\-=)]?[\t ]*([^\s;\d]*)/u', $keyText, $pairs, PREG_SET_ORDER);
            foreach ($pairs as $pair) {
                $keys[(int) $pair[1]][] = mb_strtoupper($pair[2] !== '' ? $pair[2] : '?');
            }

            return [substr($text, 0, $section[0][1]), $keys];
        }

        return [$text, $keys];
    }

    private function parseQuestionBlock(string $raw, string $boldMask, array $heading, array $answerKeys, string $carryPrefix = ''): array
    {
        $number = $heading['number'];
        $correctLabels = $answerKeys[$number] ?? [];
        $inlinePattern = '/\[?[\t ]*(?:Đáp\s*án|ĐA|Answer)[\t ]*[:\-][\t ]*([A-Z?]+(?:[\t ]*[,\/][\t ]*[A-Z?]+)*)[\t ]*\]?/iu';
        preg_match_all($inlinePattern, $raw, $inline);
        $correctLabels = array_merge($correctLabels, array_map('strtoupper', $inline[1]));
        // Preserve byte positions for bold ranges when hiding inline keys.
        $raw = preg_replace_callback($inlinePattern, fn ($m) => str_repeat(' ', strlen($m[0])), $raw);
        $explanation = null;
        if (preg_match('/(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)\s*[:.]?\s*(.*)$/isu', $raw, $explanationMatch, PREG_OFFSET_CAPTURE)) {
            $explanation = $this->clean($explanationMatch[1][0]);
            $raw = substr($raw, 0, $explanationMatch[0][1]);
        }

        preg_match_all(self::OPTION_PATTERN, $raw, $matches, PREG_SET_ORDER | PREG_OFFSET_CAPTURE);
        $stemContent = $this->clean(substr($raw, 0, $matches[0][0][1] ?? strlen($raw)));
        $contentParts = array_filter([
            trim($carryPrefix),
            $stemContent,
            trim((string) ($heading['leading_images'] ?? '')),
        ], static fn (string $part): bool => $part !== '');
        $content = implode("\n", $contentParts);
        $options = [];
        $styledLabels = [];
        foreach ($matches as $index => $match) {
            $start = $match[0][1] + strlen($match[0][0]);
            $end = $matches[$index + 1][0][1] ?? strlen($raw);
            $optionText = substr($raw, $start, $end - $start);
            $label = $match['label'][0];
            // The letter alone can be bold even when Word leaves its dot unstyled.
            $boldLabel = $this->isFullyBold($raw, $boldMask, $match['label'][1], $match['label'][1] + strlen($label));
            $boldContent = $this->isFullyBold($raw, $boldMask, $start, $end);
            if (str_contains($match['marker'][0], '*')) {
                $correctLabels[] = $label;
            }
            if (str_contains($match['marker'][0].$optionText, '[[CORRECT]]') || $boldLabel || $boldContent) {
                $styledLabels[] = $label;
            }
            $options[] = ['label' => $label, 'content' => $this->clean($optionText), 'is_correct' => false];
        }
        $correctLabels = array_values(array_unique($correctLabels));
        if ($correctLabels === []) {
            $correctLabels = array_values(array_unique($styledLabels));
        }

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
        $answerKeyErrors = [];
        if ($heading['duplicate_number'] ?? false) {
            $answerKeyErrors[] = 'Số câu '.$number.' bị trùng; cần xác nhận đáp án thủ công.';
        }
        if ($correctLabels === []) {
            $errors[] = 'Chưa xác định được đáp án đúng.';
        } elseif (count($correctLabels) > 1) {
            $answerKeyErrors[] = 'Đáp án đúng xung đột hoặc có nhiều phương án được đánh dấu: '.implode(', ', $correctLabels).'.';
        }
        $answerKeyErrors = array_merge($answerKeyErrors, array_values(array_map(fn ($label) => 'Đáp án đúng '.$label.' không có trong danh sách phương án.', array_diff($correctLabels, $labels))));
        foreach ($options as &$option) {
            $option['is_correct'] = $answerKeyErrors === [] && in_array($option['label'], $correctLabels, true);
        }
        unset($option);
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

    private function isFullyBold(string $text, string $boldMask, int $start, int $end): bool
    {
        $hasContent = false;
        for ($i = $start; $i < $end; $i++) {
            if (ctype_space($text[$i])) {
                continue;
            }
            $hasContent = true;
            if (($boldMask[$i] ?? '0') !== '1') {
                return false;
            }
        }

        return $hasContent;
    }

    private function clean(string $text): string
    {
        return trim(str_replace('[[CORRECT]]', '', $text));
    }

    /**
     * Detach standalone image lines or shared context prompts at the very end of a question block
     * (after its last option) so they are prepended to the following question's stem.
     */
    private function detachTrailingNextQuestionPrefix(string $raw, string $boldMask): array
    {
        $hasExplanation = preg_match('/(?:^|\n)[\t ]*(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)\s*[:.]?/iu', $raw) === 1;
        if (preg_match_all(self::OPTION_PATTERN, $raw, $optMatches, PREG_SET_ORDER | PREG_OFFSET_CAPTURE) === 0) {
            return [$raw, $boldMask, ''];
        }

        $lastOpt = $optMatches[array_key_last($optMatches)];
        $lastOptContentStart = $lastOpt[0][1] + strlen($lastOpt[0][0]);
        $newlinePos = strpos($raw, "\n", $lastOptContentStart);
        if ($newlinePos === false) {
            return [$raw, $boldMask, ''];
        }

        $firstLineContent = $this->clean(substr($raw, $lastOptContentStart, $newlinePos - $lastOptContentStart));
        $tailOffset = $newlinePos + 1;
        $tail = substr($raw, $tailOffset);
        $tailLines = preg_split('/\n/', $tail, -1, PREG_SPLIT_OFFSET_CAPTURE);

        $detachLineIndex = null;
        $sawContextIntro = false;

        for ($i = count($tailLines) - 1; $i >= 0; $i--) {
            $trimmed = trim($tailLines[$i][0]);
            if ($trimmed === '') {
                continue;
            }

            if ($this->isSharedContextIntroLine($trimmed)) {
                $detachLineIndex = $i;
                $sawContextIntro = true;

                continue;
            }

            if ($this->isStandaloneImageLine($trimmed)) {
                $detachLineIndex = $i;

                continue;
            }

            break;
        }

        if ($detachLineIndex === null || ($hasExplanation && ! $sawContextIntro) || (! $sawContextIntro && $firstLineContent === '')) {
            return [$raw, $boldMask, ''];
        }

        $detachStart = $tailOffset + $tailLines[$detachLineIndex][1];
        $detached = trim(substr($raw, $detachStart));

        return [substr($raw, 0, $detachStart), substr($boldMask, 0, $detachStart), $detached];
    }

    private function isStandaloneImageLine(string $trimmedLine): bool
    {
        return preg_match('/^(?:[\t ]*<img\b[^>]*>[\t ]*)+$/iu', $trimmedLine) === 1;
    }

    private function isSharedContextIntroLine(string $trimmedLine): bool
    {
        return preg_match(
            '/^(?:(?:Dùng|Sử\s*dụng)\s+(?:ngữ\s*liệu|thông\s*tin|dữ\s*liệu|đoạn\s*văn|bảng|đồ\s*thị|hình)|(?:Đọc|Quan\s*sát|Dựa\s*vào)\s+(?:đoạn\s*văn|ngữ\s*liệu|bài\s*đọc|hình|bảng|đồ\s*thị|sơ\s*đồ)|(?:Ngữ\s*liệu|Đoạn\s*trích)\s*(?:\d*\s*)?[:.]|Read\s+the\s+following\b)|\btrả\s*lời\s+(?:các\s+)?câu(?:\s*hỏi)?\s*\d+/iu',
            $trimmedLine,
        ) === 1;
    }
}
