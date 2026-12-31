<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    /**
     * Warga hanya dapat mengubah nomor telepon, email, dan alamat rumah sendiri.
     * Nama, NIK, dan perumahan dikelola oleh pengurus lewat data warga.
     */
    public function update(Request $request): UserResource
    {
        $user = $request->user();

        $data = $request->validate([
            'phone' => ['sometimes', 'required', 'string', 'max:25'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:100'],
            'alamat' => ['sometimes', 'required', 'string', 'max:120'],
            'panic_message' => ['nullable', 'string', 'max:300'],
        ], [
            'phone.required' => 'Nomor HP wajib diisi.',
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'email.max' => 'Email maksimal 100 karakter.',
            'alamat.required' => 'Alamat rumah (blok/nomor) wajib diisi.',
            'alamat.max' => 'Alamat rumah maksimal 120 karakter.',
            'panic_message.max' => 'Pesan darurat maksimal 300 karakter.',
        ]);

        if (array_key_exists('phone', $data)) {
            $phone = Phone::normalize($data['phone']);
            if (! Phone::isValid($phone)) {
                throw ValidationException::withMessages([
                    'phone' => 'Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx.',
                ]);
            }
            if (User::where('phone', $phone)->whereKeyNot($user->id)->exists()) {
                throw ValidationException::withMessages([
                    'phone' => 'Nomor HP sudah dipakai akun lain.',
                ]);
            }
            $data['phone'] = $phone;
        }

        if (array_key_exists('email', $data)) {
            $email = strtolower(trim($data['email']));
            if (User::where('email', $email)->whereKeyNot($user->id)->exists()) {
                throw ValidationException::withMessages([
                    'email' => 'Email sudah dipakai akun lain.',
                ]);
            }
            $data['email'] = $email;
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
