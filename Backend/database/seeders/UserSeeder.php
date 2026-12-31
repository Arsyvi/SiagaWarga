<?php

namespace Database\Seeders;

use App\Models\Perumahan;
use App\Models\User;
use App\Models\UserReport;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Data warga awal untuk satu perumahan.
     * Setiap warga masuk memakai NIK; kata sandi awal sama dengan NIK.
     * Owner (pemilik aplikasi) : 3273010101700001 (Budi Santoso)
     * Pak RT (role admin)      : 3273010201750002 (Siti Rahayu)
     * Warga                    : 3273010301800003 (Ahmad Fauzi) dan warga lain
     */
    public function run(): void
    {
        $perumahan = Perumahan::query()->firstOrFail();

        $rows = [
            ['Budi Santoso', '3273010101700001', '081200000001', 'budi@siagawarga.id', 'Blok A1 / No. 1', User::ROLE_OWNER, null],
            ['Siti Rahayu', '3273010201750002', '081200000002', 'siti@siagawarga.id', 'Blok A2 / No. 5', User::ROLE_ADMIN, null],
            ['Ahmad Fauzi', '3273010301800003', '081200000003', 'ahmad@siagawarga.id', 'Blok B1 / No. 12', User::ROLE_USER, 'Tolong! Ada orang tidak dikenal mencoba masuk ke rumah saya di Blok B1 No. 12.'],
            ['Dewi Lestari', '3273010401810004', '081200000004', 'dewi@siagawarga.id', 'Blok C2 / No. 8', User::ROLE_USER, null],
            ['Joko Prasetyo', '3273010501820005', '081200000005', 'joko@siagawarga.id', 'Blok D1 / No. 3', User::ROLE_USER, null],
            ['Slamet Riyadi', '3273010601830006', '081200000006', 'slamet@siagawarga.id', 'Blok B2 / No. 9', User::ROLE_USER, null],
            ['Rina Marlina', '3273010701760011', '081200000011', 'rina@siagawarga.id', 'Blok E1 / No. 2', User::ROLE_USER, null],
            ['Hendra Gunawan', '3273010801840012', '081200000012', 'hendra@siagawarga.id', 'Blok E1 / No. 7', User::ROLE_USER, null],
            ['Maya Sari', '3273010901850013', '081200000013', 'maya@siagawarga.id', 'Blok E2 / No. 4', User::ROLE_USER, null],
            ['Agus Setiawan', '3273011001770021', '081200000021', 'agus@siagawarga.id', 'Blok F1 / No. 3', User::ROLE_USER, null],
            ['Rudi Hartono', '3273011101860022', '081200000022', 'rudi@siagawarga.id', 'Blok F1 / No. 6', User::ROLE_USER, null],
            ['Lilis Suryani', '3273011201870023', '081200000023', 'lilis@siagawarga.id', 'Blok F2 / No. 1', User::ROLE_USER, null],
        ];

        foreach ($rows as [$name, $nik, $phone, $email, $alamat, $role, $panicMessage]) {
            $user = User::updateOrCreate(
                ['phone' => $phone],
                [
                    'nik' => $nik,
                    'name' => $name,
                    'email' => $email,
                    'perumahan_id' => $perumahan->id,
                    'alamat' => $alamat,
                    'role' => $role,
                    'panic_message' => $panicMessage,
                    'password' => $nik,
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
