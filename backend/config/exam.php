<?php

return [
    'max_upload_size_kb' => (int) env('EXAM_MAX_UPLOAD_SIZE_KB', 15360), // 15MB
    'allowed_extensions' => ['docx', 'pdf'],
    'default_grace_period_seconds' => 10,
    'default_score_scale' => 10.0,
];

