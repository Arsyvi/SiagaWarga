<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('emergencies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('perumahan_id')->constrained('perumahan')->cascadeOnDelete();
            $table->string('category', 20)->default('lainnya');
            $table->string('message', 500);
            $table->string('status', 20)->default('active');
            $table->timestamp('triggered_at')->useCurrent();
            $table->timestamp('resolved_at')->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['perumahan_id', 'status']);
            $table->index(['user_id', 'triggered_at']);
        });

        Schema::create('emergency_responses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('emergency_id')->constrained('emergencies')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('responded_at')->useCurrent();
            $table->timestamps();

            $table->unique(['emergency_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('emergency_responses');
        Schema::dropIfExists('emergencies');
    }
};
