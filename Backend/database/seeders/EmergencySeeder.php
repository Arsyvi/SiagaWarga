<?php

namespace Database\Seeders;

use App\Models\Emergency;
use App\Models\EmergencyResponse;
use App\Models\User;
use Illuminate\Database\Seeder;

class EmergencySeeder extends Seeder
{
    public function run(): void
    {
        if (Emergency::query()->exists()) {
            return;
        }

        $users = User::all()->keyBy('phone');

        // [nomor HP korban, kategori, pesan, hari lalu, jam lalu, durasi selesai (menit), nomor HP penolong]
        $rows = [
            // Perumahan Griya Asri
            ['081200000003', 'keamanan', 'Ada maling masuk ke rumah saya!', 24, 2, 18, ['081200000002', '081200000006', '081200000005']],
            ['081200000003', 'kebakaran', 'Ada asap dan api di dapur rumah Blok B1 No. 12!', 12, 5, 25, ['081200000002', '081200000004', '081200000006']],
            ['081200000003', 'medis', 'Bapak saya sesak napas, butuh bantuan segera!', 4, 3, 15, ['081200000004', '081200000006', '081200000002']],
            ['081200000004', 'keamanan', 'Ada orang mencurigakan mengintip pagar rumah.', 18, 4, 10, ['081200000003', '081200000002']],
            ['081200000004', 'medis', 'Ibu saya pingsan di kamar mandi, tolong!', 6, 7, 20, ['081200000002', '081200000006', '081200000003']],
            ['081200000006', 'kebakaran', 'Kabel listrik di teras rumah saya terbakar!', 8, 1, 30, ['081200000003', '081200000005', '081200000004']],
            ['081200000005', 'lainnya', 'Tes tombol darurat.', 21, 6, 5, ['081200000002']],
            ['081200000005', 'lainnya', 'Coba-coba tombol panic.', 15, 2, 4, ['081200000002', '081200000006']],
            ['081200000005', 'keamanan', 'Ada suara berisik di luar rumah.', 9, 8, 12, ['081200000006']],
            ['081200000005', 'lainnya', 'Tidak sengaja terpencet.', 2, 4, 6, ['081200000002']],
            ['081200000002', 'medis', 'Suami saya jatuh dari tangga, mohon bantu!', 27, 3, 20, ['081200000001', '081200000003', '081200000004']],

            // Perumahan Bumi Indah
            ['081200000012', 'keamanan', 'Pagar rumah saya dibobol orang tak dikenal!', 10, 4, 15, ['081200000011', '081200000013']],
            ['081200000012', 'kebakaran', 'Kompor gas di dapur menyala tidak terkendali!', 3, 6, 22, ['081200000011', '081200000013']],
            ['081200000013', 'medis', 'Anak saya kejang-kejang, mohon bantuan!', 14, 2, 18, ['081200000011', '081200000012']],

            // Perumahan Taman Harmoni
            ['081200000022', 'kebakaran', 'Ada kebakaran di gudang belakang rumah!', 5, 5, 25, ['081200000021', '081200000023']],
            ['081200000023', 'keamanan', 'Ada orang mencoba membuka jendela rumah saya.', 16, 3, 12, ['081200000021', '081200000022']],
        ];

        foreach ($rows as [$phone, $category, $message, $daysAgo, $hoursAgo, $durationMinutes, $responderPhones]) {
            $victim = $users[$phone] ?? null;
            if (! $victim) {
                continue;
            }

            $triggeredAt = now()->subDays($daysAgo)->subHours($hoursAgo)->startOfMinute();
            $resolvedAt = $triggeredAt->copy()->addMinutes($durationMinutes);

            $emergency = Emergency::create([
                'user_id' => $victim->id,
                'perumahan_id' => $victim->perumahan_id,
                'category' => $category,
                'message' => $message,
                'status' => Emergency::STATUS_RESOLVED,
                'triggered_at' => $triggeredAt,
                'resolved_at' => $resolvedAt,
                'resolved_by' => $victim->id,
            ]);

            foreach ($responderPhones as $index => $responderPhone) {
                $responder = $users[$responderPhone] ?? null;
                if (! $responder) {
                    continue;
                }

                EmergencyResponse::create([
                    'emergency_id' => $emergency->id,
                    'user_id' => $responder->id,
                    'responded_at' => $triggeredAt->copy()->addMinutes(2 + $index * 2),
                ]);
            }
        }
    }
}
