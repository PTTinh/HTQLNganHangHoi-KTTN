<?php

use App\Services\DocumentParser\QuestionTextParser;

return [
    // Each pattern exposes named captures "number" and "content".
    'question_patterns' => QuestionTextParser::DEFAULT_QUESTION_PATTERNS,
];
