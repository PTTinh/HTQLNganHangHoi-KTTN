<?php

return [
    'enabled' => (bool) env('AI_REVIEW_ENABLED', false),
    'api_key' => env('AI_REVIEW_API_KEY', ''),
    'model' => env('AI_REVIEW_MODEL', ''),
    // Configure prices for the selected model before enabling. USD per million tokens.
    'input_price' => (float) env('AI_REVIEW_INPUT_PRICE', 0),
    'output_price' => (float) env('AI_REVIEW_OUTPUT_PRICE', 0),
    'daily_budget_usd' => (float) env('AI_REVIEW_DAILY_BUDGET_USD', 0),
    'max_output_tokens' => 1600,
];
