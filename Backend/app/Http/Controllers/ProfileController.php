<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    public function update(Request $request): UserResource
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'alamat' => ['sometimes', 'required', 'string', 'max:120'],
            'panic_message' => ['nullable', 'string', 'max:300'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'alamat.required' => 'Alamat rumah (blok/nomor) wajib diisi.',
            'panic_message.max' => 'Pesan darurat maksimal 300 karakter.',
        ]);

        $user = $request->user();

        if (array_key_exists('name', $data)) {
            $data['name'] = trim($data['name']);
        }
        if (array_key_exists('alamat', $data)) {
            $data['alamat'] = trim($data['alamat']);
        }
        if (array_key_exists('panic_message', $data) && $data['panic_message'] !== null) {
            $data['panic_message'] = trim($data['panic_message']);
            if ($data['panic_message'] === '') {
                $data['panic_message'] = null;
            }
        }

        $user->fill($data);
        $user->save();

        return new UserResource($user->fresh()->loadResidentStats());
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ], [
            'current_password.required' => 'Kata sandi saat ini wajib diisi.',
            'password.required' => 'Kata sandi baru wajib diisi.',
            'password.min' => 'Kata sandi baru minimal 6 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
        ]);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'Kata sandi saat ini salah.',
            ]);
        }

        $user->password = $data['password'];
        $user->save();

        // Cabut token di perangkat lain, kecuali token yang sedang dipakai.
        $currentTokenId = $user->currentAccessToken()?->getKey();
        if ($currentTokenId) {
            $user->tokens()->whereKeyNot($currentTokenId)->delete();
        }

        return response()->json(['message' => 'Kata sandi berhasil diubah.']);
    }
}
