<?php

namespace Database\Seeders;

use App\Models\Perumahan;
use Illuminate\Database\Seeder;

class PerumahanSeeder extends Seeder
{
    public function run(): void
    {
        // Aplikasi ini hanya dipakai untuk satu perumahan.
        $perumahan = Perumahan::query()->oldest('id')->first() ?? new Perumahan();
        $perumahan->fill([
            'nama' => 'Mutiara Gading Riviera',
            'alamat' => 'Mutiara Gading Riviera',
            'kota' => '',
        ])->save();
    }
}
