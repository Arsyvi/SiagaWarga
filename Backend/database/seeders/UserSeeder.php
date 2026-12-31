<?php

namespace Database\Seeders;

use App\Models\Perumahan;
use App\Models\User;
use App\Models\UserReport;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Akun demo (semua kata sandi: "password").
     * Owner : 081200000001
     * Admin : 081200000002
     * Warga : 081200000003 (dan beberapa warga lain)
     */
    public function run(): void
    {
        $perumahan = Perumahan::pluck('id', 'nama');

        $rows = [
            ['Budi Santoso', '081200000001', 'budi@siagawarga.id', 'Perumahan Griya Asri', 'Blok A1 / No. 1', User::ROLE_OWNER, null],
            ['Siti Rahayu', '081200000002', 'siti@siagawarga.id', 'Perumahan Griya Asri', 'Blok A2 / No. 5', User::ROLE_ADMIN, null],
            ['Ahmad Fauzi', '081200000003', 'ahmad@siagawarga.id', 'Perumahan Griya Asri', 'Blok B1 / No. 12', User::ROLE_USER, 'Tolong! Ada orang tidak dikenal mencoba masuk ke rumah saya di Blok B1 No. 12.'],
            ['Dewi Lestari', '081200000004', 'dewi@siagawarga.id', 'Perumahan Griya Asri', 'Blok C2 / No. 8', User::ROLE_USER, null],
            ['Joko Prasetyo', '081200000005', 'joko@siagawarga.id', 'Perumahan Griya Asri', 'Blok D1 / No. 3', User::ROLE_USER, null],
            ['Slamet Riyadi', '081200000006', 'slamet@siagawarga.id', 'Perumahan Griya Asri', 'Blok B2 / No. 9', User::ROLE_USER, null],
            ['Rina Marlina', '081200000011', 'rina@siagawarga.id', 'Perumahan Bumi Indah', 'Blok A / No. 2', User::ROLE_ADMIN, null],
            ['Hendra Gunawan', '081200000012', 'hendra@siagawarga.id', 'Perumahan Bumi Indah', 'Blok B / No. 7', User::ROLE_USER, null],
            ['Maya Sari', '081200000013', 'maya@siagawarga.id', 'Perumahan Bumi Indah', 'Blok C / No. 4', User::ROLE_USER, null],
            ['Agus Setiawan', '081200000021', 'agus@siagawarga.id', 'Perumahan Taman Harmoni', 'Blok A / No. 3', User::ROLE_ADMIN, null],
            ['Rudi Hartono', '081200000022', 'rudi@siagawarga.id', 'Perumahan Taman Harmoni', 'Blok B / No. 6', User::ROLE_USER, null],
            ['Lilis Suryani', '081200000023', 'lilis@siagawarga.id', 'Perumahan Taman Harmoni', 'Blok C / No. 1', User::ROLE_USER, null],
        ];

        foreach ($rows as [$name, $phone, $email, $namaPerumahan, $alamat, $role, $panicMessage]) {
            $user = User::updateOrCreate(
                ['phone' => $phone],
                [
                    'name' => $name,
                    'email' => $email,
                    'perumahan_id' => $perumahan[$namaPerumahan] ?? null,
                    'alamat' => $alamat,
                    'role' => $role,
                    'panic_message' => $panicMessage,
                    'password' => 'password',
                    'suspended_until' => null,
                    'suspension_reason' => null,
                ],
            );

            if ($phone === '081200000005') {
                // Contoh warga yang sedang disuspend karena sering menekan panic button palsu.
                $reason = 'Pencet tombol darurat berulang kali tanpa kejadian darurat.';
                $until = now()->addDays(3);

                $user->forceFill([
                    'suspended_until' => $until,
                    'suspension_reason' => $reason,
                ])->save();

                $admin = User::where('phone', '081200000002')->first();
                if ($admin) {
                    UserReport::firstOrCreate(
                        ['reporter_id' => $admin->id, 'reported_user_id' => $user->id, 'reason' => $reason],
                        ['days' => 3, 'suspended_until' => $until],
                    );
                }
            }
        }
    }
}
