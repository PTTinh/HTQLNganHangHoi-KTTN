<?php

namespace Tests\Feature;

use App\Jobs\ReviewQuestionWithAi;
use App\Models\AiQuestionReview;
use App\Models\User;
use App\Services\AiQuestionReviewService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AiQuestionReviewTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        Http::preventStrayRequests();
        config(['ai_review.enabled' => true, 'ai_review.api_key' => 'fake-key', 'ai_review.model' => 'configured-test-model', 'ai_review.input_price' => 1, 'ai_review.output_price' => 2, 'ai_review.daily_budget_usd' => 1]);
        Sanctum::actingAs(User::factory()->create(['role' => 'teacher']));
    }

    private function question(): array
    {
        return ['question' => ['content' => '<p>2 + 2?</p><img src="private-source"><script>secret-script</script>', 'explanation' => '2 + 2 = 4', 'difficulty' => 'remember', 'options' => [['label' => 'A', 'content' => '4', 'is_correct' => true], ['label' => 'B', 'content' => '5', 'is_correct' => false]]]];
    }

    public function test_ai_is_disabled_by_default_and_students_cannot_access_it(): void
    {
        config(['ai_review.enabled' => false]);
        $this->getJson('/api/teacher/ai-reviews/config')->assertOk()->assertJsonPath('enabled', false);
        $this->postJson('/api/teacher/ai-reviews', $this->question())->assertStatus(503);
        Sanctum::actingAs(User::factory()->create(['role' => 'student']));
        $this->postJson('/api/teacher/ai-reviews', $this->question())->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_only_selected_text_is_queued_and_validated_suggestions_never_auto_edit_the_bank(): void
    {
        $response = $this->postJson('/api/teacher/ai-reviews', $this->question())->assertStatus(202);
        $id = $response->json('id');
        $this->assertSame('2 + 2?', $response->json('question.content'));
        Queue::assertPushed(ReviewQuestionWithAi::class, fn ($job) => $job->connection === 'database' && $job->queue === 'ai-review');
        $suggestions = ['issues' => ['Cần kiểm tra mức Bloom.'], 'suggestions' => [['field' => 'content', 'value' => 'Tính 2 + 2.', 'reason' => 'Yêu cầu rõ hơn.']]];
        Http::fake(['api.openai.com/*' => Http::response(['status' => 'completed', 'usage' => ['input_tokens' => 100, 'output_tokens' => 50], 'output' => [['type' => 'message', 'content' => [['type' => 'output_text', 'text' => json_encode($suggestions)]]]]])]);
        (new ReviewQuestionWithAi($id))->handle(app(AiQuestionReviewService::class));
        $this->getJson("/api/teacher/ai-reviews/$id")->assertOk()->assertJsonPath('status', 'completed')->assertJsonPath('actual_microusd', 200);
        Http::assertSent(fn ($request) => $request['store'] === false && ! str_contains($request['input'], 'private-source') && ! str_contains($request['input'], 'secret-script') && ! str_contains($request['input'], 'user_id'));
        $this->assertDatabaseCount('questions', 0);
        $this->postJson("/api/teacher/ai-reviews/$id/feedback", ['field' => 'content'])->assertOk();
        $this->postJson("/api/teacher/ai-reviews/$id/feedback", ['field' => 'content'])->assertOk();
        $this->assertSame(['content'], AiQuestionReview::find($id)->accepted_fields);
        Sanctum::actingAs(User::factory()->create(['role' => 'teacher']));
        $this->getJson("/api/teacher/ai-reviews/$id")->assertForbidden();
        $this->postJson("/api/teacher/ai-reviews/$id/feedback", ['field' => 'content'])->assertForbidden();
    }

    public function test_daily_budget_and_unknown_metadata_are_rejected_before_dispatch(): void
    {
        $input = $this->question();
        $input['question']['student_id'] = 123;
        $this->postJson('/api/teacher/ai-reviews', $input)->assertUnprocessable();
        config(['ai_review.daily_budget_usd' => 0.000001]);
        $this->postJson('/api/teacher/ai-reviews', $this->question())->assertStatus(429);
        Queue::assertNothingPushed();
        Http::assertNothingSent();
    }

    public function test_provider_failure_is_contained_and_a_job_retry_never_repeats_the_call(): void
    {
        $id = $this->postJson('/api/teacher/ai-reviews', $this->question())->assertStatus(202)->json('id');
        Http::fake(['api.openai.com/*' => Http::response(['sensitive_provider_error' => 'must-not-leak'], 500)]);
        $job = new ReviewQuestionWithAi($id);
        $job->handle(app(AiQuestionReviewService::class));
        $job->handle(app(AiQuestionReviewService::class));
        Http::assertSentCount(1);
        $this->getJson("/api/teacher/ai-reviews/$id")->assertOk()->assertJsonPath('status', 'failed')->assertJsonMissingPath('sensitive_provider_error');
        $this->assertGreaterThan(0, AiQuestionReview::find($id)->reserved_microusd);
    }

    public function test_invalid_bloom_and_incomplete_responses_fail_without_applying_anything(): void
    {
        $id = $this->postJson('/api/teacher/ai-reviews', $this->question())->assertStatus(202)->json('id');
        Http::fake(['api.openai.com/*' => Http::response(['status' => 'completed', 'output' => [['type' => 'message', 'content' => [['type' => 'output_text', 'text' => json_encode(['issues' => [], 'suggestions' => [['field' => 'difficulty', 'value' => 'invalid', 'reason' => 'bad']]])]]]]])]);
        (new ReviewQuestionWithAi($id))->handle(app(AiQuestionReviewService::class));
        $this->assertSame('failed', AiQuestionReview::find($id)->status);
        $this->assertDatabaseCount('questions', 0);
    }
}
