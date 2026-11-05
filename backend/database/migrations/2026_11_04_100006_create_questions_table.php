<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained('question_categories')->cascadeOnDelete();
            $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
            $table->foreignId('import_id')->nullable()->constrained('document_imports')->nullOnDelete();
            $table->longText('content');
            $table->enum('difficulty', ['remember', 'understand', 'apply', 'high_apply'])->default('remember');
            $table->text('explanation')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['category_id', 'difficulty', 'is_active'], 'idx_category_difficulty');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('questions');
    }
};

