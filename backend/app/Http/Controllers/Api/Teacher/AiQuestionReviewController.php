<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Jobs\ReviewQuestionWithAi;
use App\Models\AiQuestionReview;
use App\Services\AiQuestionReviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AiQuestionReviewController extends Controller
{
    public function config(AiQuestionReviewService $service): JsonResponse
    {
        return response()->json(['enabled' => $service->ready()]);
    }

    public function store(Request $request, AiQuestionReviewService $service): JsonResponse
    {
        abort_unless($service->ready(), 503, 'Trợ lý AI chưa được bật. Bạn vẫn có thể sửa và lưu câu hỏi thủ công.');
        $input = $request->validate([
            'question' => 'required|array:content,explanation,difficulty,options',
            'question.content' => 'required|string|max:12000',
            'question.explanation' => 'nullable|string|max:8000',
            'question.difficulty' => 'required|in:remember,understand,apply,high_apply',
            'question.options' => 'required|array|min:2|max:6',
            'question.options.*' => 'required|array:label,content,is_correct',
            'question.options.*.label' => 'required|string|max:2',
            'question.options.*.content' => 'required|string|max:4000',
            'question.options.*.is_correct' => 'required|boolean',
        ]);
        $clean = fn ($value) => trim(html_entity_decode(strip_tags(preg_replace('/<(script|style)\b[^>]*>.*?<\/\1>/is', '', $value ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        $question = $input['question'];
        $question['content'] = $clean($question['content']);
        $question['explanation'] = $clean($question['explanation'] ?? '');
        foreach ($question['options'] as &$option) {
            $option['content'] = $clean($option['content']);
        }
        unset($option);

        // UTF-8 byte count is a conservative token bound; include request/schema overhead.
        $payload = $service->payload($question, config('ai_review.model'));
        $reserved = (int) ceil((strlen(json_encode($payload, JSON_THROW_ON_ERROR)) + 4096) * config('ai_review.input_price')
            + config('ai_review.max_output_tokens') * config('ai_review.output_price'));
        $review = DB::transaction(function () use ($question, $reserved, $request) {
            $day = now()->toDateString();
            DB::table('ai_review_budgets')->insertOrIgnore(['day' => $day, 'reserved_microusd' => 0]);
            $budget = DB::table('ai_review_budgets')->where('day', $day)->lockForUpdate()->first();
            abort_if($budget->reserved_microusd + $reserved > (int) floor(config('ai_review.daily_budget_usd') * 1000000), 429, 'Đã đạt ngân sách AI trong ngày. Hãy tiếp tục rà câu hỏi thủ công.');
            DB::table('ai_review_budgets')->where('day', $day)->increment('reserved_microusd', $reserved);
            $review = AiQuestionReview::create([
                'user_id' => $request->user()->id, 'question' => $question,
                'model' => config('ai_review.model'), 'reserved_microusd' => $reserved,
                'input_price' => config('ai_review.input_price'), 'output_price' => config('ai_review.output_price'),
            ]);
            ReviewQuestionWithAi::dispatch($review->id)->afterCommit();

            return $review;
        });

        return response()->json($review, 202)->header('Cache-Control', 'no-store');
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $review = AiQuestionReview::findOrFail($id);
        abort_unless($review->user_id === $request->user()->id, 403);
        if ($review->status === 'processing' && $review->updated_at->lt(now()->subMinutes(5))) {
            $review->update(['status' => 'failed', 'completed_at' => now()]);
        }

        return response()->json($review)->header('Cache-Control', 'no-store');
    }

    public function feedback(Request $request, int $id): JsonResponse
    {
        $input = $request->validate(['field' => 'required|string|max:32']);

        return DB::transaction(function () use ($request, $id, $input) {
            $review = AiQuestionReview::whereKey($id)->lockForUpdate()->firstOrFail();
            abort_unless($review->user_id === $request->user()->id, 403);
            abort_unless($review->status === 'completed' && collect($review->result['suggestions'] ?? [])->contains('field', $input['field']), 422);
            $review->update(['accepted_fields' => array_values(array_unique([...($review->accepted_fields ?? []), $input['field']]))]);

            return response()->json(['message' => 'Đã ghi nhận gợi ý được chấp nhận.']);
        });
    }
}
