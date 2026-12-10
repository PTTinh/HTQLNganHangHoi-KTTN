<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_review_budgets', function (Blueprint $table) {
            $table->date('day')->primary();
            $table->unsignedBigInteger('reserved_microusd')->default(0);
        });
        Schema::create('ai_question_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->json('question');
            $table->string('model');
            $table->string('status', 16)->default('queued');
            $table->json('result')->nullable();
            $table->json('accepted_fields')->nullable();
            $table->unsignedBigInteger('reserved_microusd');
            $table->unsignedBigInteger('actual_microusd')->nullable();
            $table->decimal('input_price', 12, 6);
            $table->decimal('output_price', 12, 6);
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_question_reviews');
        Schema::dropIfExists('ai_review_budgets');
    }
};
