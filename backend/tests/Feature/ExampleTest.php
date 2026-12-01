<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
    }

    public function test_spa_and_storage_fallback_routes_work_for_cpanel_deployment(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('questions/demo/test.png', 'png-binary-content');

        // SPA client-side deep links fall back to 200 instead of 404
        $this->get('/login')->assertStatus(200);
        $this->get('/student/exam-room/123')->assertStatus(200);

        // Storage fallback route serves public disk files when symlink is unavailable
        $storageResponse = $this->get('/storage/questions/demo/test.png')->assertStatus(200);
        $this->assertSame('png-binary-content', $storageResponse->streamedContent());

        $this->get('/storage/questions/demo/missing.png')->assertNotFound();

        // Private imports & path traversal are never exposed via /storage fallback
        Storage::disk('public')->put('imports/secret.docx', 'secret-doc');
        $this->get('/storage/imports/secret.docx')->assertNotFound();
        $this->get('/storage/../.env')->assertNotFound();

        // Unknown API routes still return 404 JSON
        $this->getJson('/api/unknown-cpanel-endpoint')->assertNotFound();
    }
}
