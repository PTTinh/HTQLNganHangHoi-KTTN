<?php

namespace Tests\Feature;

use App\Models\DocumentImport;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PrivatizeImportOriginalsTest extends TestCase
{
    use DatabaseMigrations;

    private function record(User $owner, string $path): DocumentImport
    {
        return DocumentImport::create([
            'uploaded_by' => $owner->id, 'original_filename' => 'fixture.docx',
            'file_path' => $path, 'file_type' => 'docx', 'status' => 'draft',
        ]);
    }

    public function test_inspection_is_read_only_and_apply_moves_verified_files_and_resumes(): void
    {
        $public = Storage::fake('public');
        $private = Storage::fake('local');
        $owner = User::factory()->create(['role' => 'teacher']);
        $import = $this->record($owner, 'imports/doc_old.docx');
        $duplicate = $this->record($owner, 'imports/done/copy.docx');
        $public->put($import->file_path, 'original fixture');
        $public->put($duplicate->file_path, 'identical fixture');
        $private->put($duplicate->file_path, 'identical fixture');
        $public->put('samples/sample.docx', 'public sample');
        $this->artisan('imports:privatize-originals')->assertSuccessful();
        $private->assertMissing($import->file_path);
        $public->assertExists([$import->file_path, $duplicate->file_path]);

        $download = "/api/teacher/imports/{$import->id}/file";
        Sanctum::actingAs($owner);
        $this->assertSame('original fixture', $this->get($download)->assertOk()->streamedContent());
        $this->artisan('imports:privatize-originals --apply')->assertSuccessful();
        $public->assertMissing([$import->file_path, $duplicate->file_path]);
        $this->assertSame('original fixture', $private->get($import->file_path));
        $this->assertSame('identical fixture', $private->get($duplicate->file_path));
        $this->assertSame($import->file_path, $import->fresh()->file_path);
        $this->artisan('imports:privatize-originals --apply')->assertSuccessful();
        $this->assertSame('original fixture', $this->get($download)->assertOk()->streamedContent());
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->get($download)->assertOk();
        Sanctum::actingAs(User::factory()->create(['role' => 'teacher']));
        $this->getJson($download)->assertForbidden();
        Sanctum::actingAs(User::factory()->create(['role' => 'student']));
        $this->getJson($download)->assertForbidden();
        $public->assertExists('samples/sample.docx');
    }

    public function test_conflicts_orphans_missing_and_unexpected_paths_are_reported_and_preserved(): void
    {
        $public = Storage::fake('public');
        $private = Storage::fake('local');
        $owner = User::factory()->create(['role' => 'teacher']);
        $conflict = $this->record($owner, 'imports/conflict.docx');
        $missing = $this->record($owner, 'imports/missing.docx');
        $invalid = $this->record($owner, 'imports/../questions/image.png');
        $public->put('questions/image.png', 'question picture');
        $public->put($conflict->file_path, 'old bytes');
        $private->put($conflict->file_path, 'different bytes');
        $public->put('imports/orphan.docx', 'untracked');
        foreach (['', ' --apply'] as $mode) {
            $this->artisan('imports:privatize-originals'.$mode)
                ->expectsOutputToContain("Bản nhập #{$conflict->id}:")
                ->expectsOutputToContain("Bản nhập #{$missing->id}:")
                ->expectsOutputToContain("Bản nhập #{$invalid->id}:")
                ->expectsOutputToContain('imports/orphan.docx')->assertFailed();
        }
        $this->assertSame('old bytes', $public->get($conflict->file_path));
        $this->assertSame('different bytes', $private->get($conflict->file_path));
        $public->assertExists(['imports/orphan.docx', 'questions/image.png']);
        $private->assertMissing(['imports/orphan.docx', 'questions/image.png']);
    }
}
