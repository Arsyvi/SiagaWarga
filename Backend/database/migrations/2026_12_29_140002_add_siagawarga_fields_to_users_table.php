<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('email')->nullable()->change();
            $table->foreignId('perumahan_id')->nullable()->after('id')->constrained('perumahan')->nullOnDelete();
            $table->string('phone', 20)->nullable()->unique()->after('email');
            $table->string('alamat', 120)->nullable()->after('phone');
            $table->string('role', 20)->default('user')->after('alamat');
            $table->string('panic_message', 300)->nullable()->after('role');
            $table->timestamp('suspended_until')->nullable()->after('panic_message');
            $table->string('suspension_reason', 255)->nullable()->after('suspended_until');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('perumahan_id');
            $table->dropColumn(['phone', 'alamat', 'role', 'panic_message', 'suspended_until', 'suspension_reason']);
            $table->string('email')->nullable(false)->change();
        });
    }
};
