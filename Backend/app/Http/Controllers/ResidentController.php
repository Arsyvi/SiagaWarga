<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\Emergency;
use App\Models\Perumahan;
use App\Models\User;
use App\Models\UserReport;
use App\Support\Phone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ResidentController extends Controller
{
    /**
     * Daftar seluruh warga + jumlah pemakaian panic button.
     * Aplikasi hanya untuk satu perumahan, sehingga seluruh data warga ditampilkan.
     */
    public function index(Request $request)
    {
        $query = User::query()
            ->with('perumahan')
            ->withCount([
                'emergencies',
                'emergencies as active_emergencies_count' => fn ($q) => $q->where('status', Emergency::STATUS_ACTIVE),
            ])
            ->withMax('emergencies', 'triggered_at');

        if ($request->filled('search')) {
            $search = '%'.trim((string) $request->query('search')).'%';
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', $search)
                    ->orWhere('nik', 'like', $search)
                    ->orWhere('email', 'like', $search)
                    ->orWhere('phone', 'like', $search)
                    ->orWhere('alamat', 'like', $search);
            });
        }

        $users = $query
            ->orderByRaw("CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END")
            ->orderBy('name')
            ->get();

        return UserResource::collection($users);
    }

    /**
     * Tambah data warga baru. Kata sandi awal warga = NIK.
     * Semua warga otomatis masuk ke satu perumahan aplikasi.
     */
    public function store(Request $request): JsonResponse
    {
        $this->normalizeResidentInput($request);

        $data = $request->validate(
            $this->residentRules(),
            $this->residentMessages(),
        );

        $perumahanId = Perumahan::query()->oldest('id')->value('id');
        if (! $perumahanId) {
            throw ValidationException::withMessages([
                'perumahan_id' => 'Data perumahan belum tersedia. Jalankan seeder terlebih dahulu.',
            ]);
        }

        $payload = $this->prepareResidentPayload($data);

        $user = User::create(array_merge($payload, [
            'perumahan_id' => (int) $perumahanId,
            'role' => User::ROLE_USER,
            'password' => $payload['nik'],
        ]));

        return response()->json([
            'message' => "{$user->name} berhasil ditambahkan. Kata sandi awal sama dengan NIK.",
            'user' => new UserResource($user->fresh()->loadResidentStats()),
        ], 201);
    }

    /**
     * Edit data warga (nama, NIK, telepon, email, alamat).
     */
    public function update(Request $request, User $user): JsonResponse
    {
        $auth = $request->user();
        $this->authorizeTarget($auth, $user, 'update');

        $this->normalizeResidentInput($request);

        $data = $request->validate(
            $this->residentRules($user),
            $this->residentMessages(),
        );

        $user->fill($this->prepareResidentPayload($data));
        $user->save();

        return response()->json([
            'message' => "Data {$user->name} berhasil diperbarui.",
            'user' => new UserResource($user->fresh()->loadResidentStats()),
        ]);
    }

    /**
     * Hapus data warga beserta riwayat yang terkait.
     */
    public function destroy(Request $request, User $user): JsonResponse
    {
        $auth = $request->user();
        $this->authorizeTarget($auth, $user, 'delete');

        $name = $user->name;

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->delete();
        });

        return response()->json([
            'message' => "Data {$name} berhasil dihapus.",
        ]);
    }

    /**
     * Laporkan & suspend warga sehingga tidak bisa memakai panic button selama N hari.
     */
    public function suspend(Request $request, User $user): JsonResponse
    {
        $auth = $request->user();
        $this->authorizeTarget($auth, $user);

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:200'],
            'days' => ['required', 'integer', 'min:1', 'max:90'],
        ], [
            'reason.required' => 'Alasan suspend wajib diisi.',
            'reason.max' => 'Alasan suspend maksimal 200 karakter.',
            'days.required' => 'Durasi suspend wajib dipilih.',
            'days.integer' => 'Durasi suspend tidak valid.',
            'days.min' => 'Durasi suspend minimal 1 hari.',
            'days.max' => 'Durasi suspend maksimal 90 hari.',
        ]);

        $reason = trim($data['reason']);
        $days = (int) $data['days'];
        $until = now()->addDays($days);

        $user->forceFill([
            'suspended_until' => $until,
            'suspension_reason' => $reason,
        ])->save();

        UserReport::create([
            'reporter_id' => $auth->id,
            'reported_user_id' => $user->id,
            'reason' => $reason,
            'days' => $days,
            'suspended_until' => $until,
        ]);

        return response()->json([
            'message' => "{$user->name} berhasil disuspend selama {$days} hari.",
            'user' => new UserResource($user->fresh()->loadResidentStats()),
        ]);
    }

    /**
     * Cabut suspend lebih awal.
     */
    public function unsuspend(Request $request, User $user): JsonResponse
    {
        $auth = $request->user();
        $this->authorizeTarget($auth, $user);

        $user->forceFill([
            'suspended_until' => null,
            'suspension_reason' => null,
        ])->save();

        return response()->json([
            'message' => "Suspend untuk {$user->name} telah dicabut.",
            'user' => new UserResource($user->fresh()->loadResidentStats()),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function residentRules(?User $ignore = null): array
    {
        $uniqueNik = Rule::unique('users', 'nik');
        $uniquePhone = Rule::unique('users', 'phone');
        $uniqueEmail = Rule::unique('users', 'email');

        if ($ignore) {
            $uniqueNik->ignore($ignore->id);
            $uniquePhone->ignore($ignore->id);
            $uniqueEmail->ignore($ignore->id);
        }

        return [
            'name' => ['required', 'string', 'max:100'],
            'nik' => ['required', 'string', 'digits:16', $uniqueNik],
            'phone' => ['required', 'string', 'max:25', 'regex:/^0[0-9]{8,14}$/', $uniquePhone],
            'email' => ['required', 'string', 'email', 'max:100', $uniqueEmail],
            'alamat' => ['required', 'string', 'max:120'],
        ];
    }

    /**
     * @return array<string, string>
     */
    private function residentMessages(): array
    {
        return [
            'name.required' => 'Nama warga wajib diisi.',
            'name.max' => 'Nama warga maksimal 100 karakter.',
            'nik.required' => 'NIK wajib diisi.',
            'nik.digits' => 'NIK harus 16 digit angka.',
            'nik.unique' => 'NIK sudah terdaftar untuk warga lain.',
            'phone.required' => 'Nomor telepon wajib diisi.',
            'phone.regex' => 'Nomor telepon tidak valid. Gunakan format 08xxxxxxxxxx.',
            'phone.unique' => 'Nomor telepon sudah terdaftar untuk warga lain.',
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'email.unique' => 'Email sudah terdaftar untuk warga lain.',
            'alamat.required' => 'Alamat rumah wajib diisi.',
            'alamat.max' => 'Alamat rumah maksimal 120 karakter.',
        ];
    }

    /**
     * Rapikan input sebelum validasi agar pengecekan unik konsisten dengan data tersimpan.
     */
    private function normalizeResidentInput(Request $request): void
    {
        if ($request->filled('nik')) {
            $request->merge(['nik' => trim((string) $request->input('nik'))]);
        }
        if ($request->filled('phone')) {
            $request->merge(['phone' => Phone::normalize((string) $request->input('phone'))]);
        }
        if ($request->filled('email')) {
            $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{name: string, nik: string, phone: string, email: string, alamat: string}
     */
    private function prepareResidentPayload(array $data): array
    {
        return [
            'name' => trim((string) $data['name']),
            'nik' => trim((string) $data['nik']),
            'phone' => (string) $data['phone'],
            'email' => strtolower(trim((string) $data['email'])),
            'alamat' => trim((string) $data['alamat']),
        ];
    }

    /**
     * Aturan siapa boleh mengelola siapa (semua berada di satu perumahan):
     * - Owner: semua warga non-owner.
     * - Ketua RT (role admin): hanya warga biasa (role user).
     */
    private function authorizeTarget(User $actor, User $target, string $action = 'suspend'): void
    {
        if ($target->isOwner()) {
            $message = match ($action) {
                'update' => 'Data Owner tidak dapat diubah.',
                'delete' => 'Owner tidak dapat dihapus.',
                default => 'Owner tidak dapat disuspend.',
            };
            abort(403, $message);
        }

        if ($target->id === $actor->id) {
            $message = match ($action) {
                'update' => 'Anda tidak dapat mengubah data akun sendiri.',
                'delete' => 'Anda tidak dapat menghapus akun sendiri.',
                default => 'Anda tidak dapat mensuspend akun sendiri.',
            };
            abort(422, $message);
        }

        if ($actor->isOwner()) {
            return;
        }

        if ($target->role !== User::ROLE_USER) {
            $message = match ($action) {
                'update' => 'Ketua RT hanya dapat mengubah data warga biasa.',
                'delete' => 'Ketua RT hanya dapat menghapus data warga biasa.',
                default => 'Ketua RT hanya dapat mensuspend warga biasa.',
            };
            abort(403, $message);
        }
    }
}
