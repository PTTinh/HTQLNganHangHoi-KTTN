<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_imports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('uploaded_by')->constrained('users')->cascadeOnDelete();
            $table->string('original_filename', 255);
            $table->string('file_path', 255);
            $table->enum('file_type', ['docx', 'pdf']);
            $table->unsignedInteger('parsed_count')->default(0);
            $table->enum('status', ['draft', 'completed', 'failed'])->default('draft');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_imports');
    }
};

