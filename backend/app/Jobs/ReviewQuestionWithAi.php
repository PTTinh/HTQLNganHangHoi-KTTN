<?php

namespace App\Jobs;

use App\Models\AiQuestionReview;
use App\Services\AiQuestionReviewService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\WithoutOverlapping;

class ReviewQuestionWithAi implements ShouldQueue
{
    use Queueable;

    public int $tries = 30;

    public int $timeout = 35;

    public function __construct(public int $reviewId)
    {
        $this->onConnection('database')->onQueue('ai-review');
    }

    public function middleware(): array
    {
        return [(new WithoutOverlapping('ai-review-global'))->shared()->releaseAfter(10)->expireAfter(60)];
    }

    public function handle(AiQuestionReviewService $service): void
    {
        $review = AiQuestionReview::find($this->reviewId);
        if (! $review || $review->status !== 'queued') {
            return;
        }
        if (! $service->ready()) {
            $review->update(['status' => 'failed', 'completed_at' => now()]);

            return;
        }
        // Claim before calling the provider; worker retries never repeat a possibly charged call.
        if (! AiQuestionReview::whereKey($review->id)->where('status', 'queued')->update(['status' => 'processing', 'updated_at' => now()])) {
            return;
        }
        try {
            $service->process($review);
        } catch (\Throwable) {
            // Do not put prompts, provider bodies or credentials in logs/API errors.
            $review->update(['status' => 'failed', 'completed_at' => now()]);
        }
    }

    public function failed(?\Throwable $exception): void
    {
        AiQuestionReview::whereKey($this->reviewId)->whereIn('status', ['queued', 'processing'])->update(['status' => 'failed', 'completed_at' => now()]);
    }
}
