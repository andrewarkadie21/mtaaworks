<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vouches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('voucher_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('vouched_user_id')->constrained('users')->onDelete('cascade');
            $table->decimal('weight', 5, 4)->default(1.0000);
            $table->text('relationship_note')->nullable();
            $table->timestamps();

            $table->unique(['voucher_id', 'vouched_user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vouches');
    }
};
