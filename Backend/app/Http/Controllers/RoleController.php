<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RoleController extends Controller
{
    /**
     * Owner (pemilik aplikasi) mengangkat atau mencabut peran Ketua RT (role admin) seseorang.
     */
    public function update(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'role' => ['required', 'string', 'in:admin,user'],
        ], [
            'role.required' => 'Peran baru wajib dipilih.',
            'role.in' => 'Peran hanya dapat diubah menjadi Ketua RT atau Warga.',
        ]);

        if ($user->isOwner()) {
            return response()->json(['message' => 'Peran owner tidak dapat diubah.'], 403);
        }

        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'Anda tidak dapat mengubah peran akun sendiri.'], 422);
        }

        $user->role = $data['role'];
        $user->save();

        $label = $data['role'] === User::ROLE_ADMIN ? 'Ketua RT' : 'Warga';

        return response()->json([
            'message' => "Peran {$user->name} berhasil diubah menjadi {$label}.",
            'user' => new UserResource($user->fresh()->loadResidentStats()),
        ]);
    }
}
