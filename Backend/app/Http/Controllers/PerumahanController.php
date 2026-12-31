<?php

namespace App\Http\Controllers;

use App\Http\Resources\PerumahanResource;
use App\Models\Perumahan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PerumahanController extends Controller
{
    /**
     * Daftar perumahan publik (dipakai saat pendaftaran).
     */
    public function publicIndex()
    {
        return PerumahanResource::collection(
            Perumahan::query()->withCount('users')->orderBy('nama')->get()
        );
    }

    /**
     * Daftar perumahan untuk pengurus (dilengkapi jumlah warga & panggilan darurat).
     */
    public function index()
    {
        return PerumahanResource::collection(
            Perumahan::query()->withCount(['users', 'emergencies'])->orderBy('nama')->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validateData($request);

        $perumahan = Perumahan::create($data);
        $perumahan->loadCount(['users', 'emergencies']);

        return (new PerumahanResource($perumahan))->response()->setStatusCode(201);
    }

    public function update(Request $request, Perumahan $perumahan): PerumahanResource
    {
        $data = $this->validateData($request);

        $perumahan->update($data);
        $perumahan->loadCount(['users', 'emergencies']);

        return new PerumahanResource($perumahan);
    }

    public function destroy(Perumahan $perumahan): JsonResponse
    {
        if ($perumahan->users()->exists()) {
            return response()->json([
                'message' => 'Perumahan tidak dapat dihapus karena masih memiliki warga terdaftar.',
            ], 422);
        }

        $perumahan->delete();

        return response()->json(['message' => 'Perumahan berhasil dihapus.']);
    }

    /**
     * @return array{nama: string, alamat: string, kota: string}
     */
    private function validateData(Request $request): array
    {
        $data = $request->validate([
            'nama' => ['required', 'string', 'max:120'],
            'alamat' => ['required', 'string', 'max:200'],
            'kota' => ['required', 'string', 'max:100'],
        ], [
            'nama.required' => 'Nama perumahan wajib diisi.',
            'alamat.required' => 'Alamat perumahan wajib diisi.',
            'kota.required' => 'Kota wajib diisi.',
        ]);

        $data['nama'] = trim($data['nama']);
        $data['alamat'] = trim($data['alamat']);
        $data['kota'] = trim($data['kota']);

        return $data;
    }
}
