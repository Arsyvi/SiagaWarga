<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\Emergency;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'max:25'],
            'perumahan_id' => ['required', 'integer', 'exists:perumahan,id'],
            'alamat' => ['required', 'string', 'max:120'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'phone.required' => 'Nomor HP wajib diisi.',
            'perumahan_id.required' => 'Pilih perumahan tempat Anda tinggal.',
            'perumahan_id.exists' => 'Perumahan yang dipilih tidak ditemukan.',
            'alamat.required' => 'Alamat rumah (blok/nomor) wajib diisi.',
            'password.required' => 'Kata sandi wajib diisi.',
            'password.min' => 'Kata sandi minimal 6 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi tidak cocok.',
        ]);

        $phone = Phone::normalize($data['phone']);

        if (! Phone::isValid($phone)) {
            throw ValidationException::withMessages([
                'phone' => 'Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx.',
            ]);
        }

        if (User::where('phone', $phone)->exists()) {
            throw ValidationException::withMessages([
                'phone' => 'Nomor HP sudah terdaftar. Silakan masuk.',
            ]);
        }

        $user = User::create([
            'name' => trim($data['name']),
            'phone' => $phone,
            'perumahan_id' => $data['perumahan_id'],
            'alamat' => trim($data['alamat']),
            'password' => $data['password'],
            'role' => User::ROLE_USER,
        ]);

        $token = $user->createToken('siagawarga-mobile')->plainTextToken;

        return response()->json([
            'message' => 'Pendaftaran berhasil.',
            'token' => $token,
            'user' => new UserResource($user->loadResidentStats()),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'identifier' => ['required', 'string', 'max:100'],
            'password' => ['required', 'string'],
        ], [
            'identifier.required' => 'Nomor HP atau email wajib diisi.',
            'password.required' => 'Kata sandi wajib diisi.',
        ]);

        $identifier = trim($data['identifier']);

        if (str_contains($identifier, '@')) {
            $user = User::where('email', strtolower($identifier))->first();
        } else {
            $user = User::where('phone', Phone::normalize($identifier))->first();
        }

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'identifier' => 'Nomor HP/email atau kata sandi salah.',
            ]);
        }

        $token = $user->createToken('siagawarga-mobile')->plainTextToken;

        return response()->json([
            'message' => 'Berhasil masuk.',
            'token' => $token,
            'user' => new UserResource($user->loadResidentStats()),
        ]);
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user()->loadResidentStats());
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Berhasil keluar.']);
    }
}
