<?php

namespace Database\Seeders;

use App\Models\Perumahan;
use Illuminate\Database\Seeder;

class PerumahanSeeder extends Seeder
{
    public function run(): void
    {
        $rows = [
            [
                'nama' => 'Perumahan Griya Asri',
                'alamat' => 'Jl. Melati Raya No. 1, Sukamaju',
                'kota' => 'Bandung',
            ],
            [
                'nama' => 'Perumahan Bumi Indah',
                'alamat' => 'Jl. Anggrek Blok A, Cibodas',
                'kota' => 'Tangerang',
            ],
            [
                'nama' => 'Perumahan Taman Harmoni',
                'alamat' => 'Jl. Kenanga No. 8, Mojosongo',
                'kota' => 'Surakarta',
            ],
        ];

        foreach ($rows as $row) {
            Perumahan::updateOrCreate(['nama' => $row['nama']], $row);
        }
    }
}
