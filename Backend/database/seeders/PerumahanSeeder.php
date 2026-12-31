<?php

namespace Database\Seeders;

use App\Models\Perumahan;
use Illuminate\Database\Seeder;

class PerumahanSeeder extends Seeder
{
    public function run(): void
    {
        // Aplikasi ini hanya dipakai untuk satu perumahan.
        Perumahan::updateOrCreate(
            ['nama' => 'Perumahan Griya Asri'],
            [
                'alamat' => 'Jl. Melati Raya No. 1, Sukamaju',
                'kota' => 'Bandung',
            ],
        );
    }
}
