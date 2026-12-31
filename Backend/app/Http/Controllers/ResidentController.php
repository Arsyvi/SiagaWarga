<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\Emergency;
use App\Models\User;
use App\Models\UserReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ResidentController extends Controller
{
    /**
     * Daftar warga + jumlah pemakaian panic button.
     * Admin hanya melihat perumahannya sendiri, owner dapat melihat semua.
     */
    public function index(Request $request)
    {
        $auth = $request->user();

        $query = User::query()
            ->with('perumahan')
            ->withCount([
                'emergencies',
                'emergencies as active_emergencies_count' => fn ($q) => $q->where('status', Emergency::STATUS_ACTIVE),
            ])
            ->withMax('emergencies', 'triggered_at');

        if ($auth->isOwner()) {
            if ($request->filled('perumahan_id')) {
                $query->where('perumahan_id', (int) $request->query('perumahan_id'));
            }
            if ($request->filled('role')) {
                $query->where('role', (string) $request->query('role'));
            }
        } else {
            $query->where('perumahan_id', $auth->perumahan_id ?? 0);
        }

        if ($request->filled('search')) {
            $search = '%'.trim((string) $request->query('search')).'%';
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', $search)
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
     * Aturan siapa boleh mensuspend siapa:
     * - Owner: semua warga non-owner di perumahan mana pun.
     * - Admin: hanya warga biasa (role user) di perumahannya sendiri.
     */
    private function authorizeTarget(User $actor, User $target): void
    {
        if ($target->isOwner()) {
            abort(403, 'Owner tidak dapat disuspend.');
        }

        if ($target->id === $actor->id) {
            abort(422, 'Anda tidak dapat melakukan tindakan ini pada akun sendiri.');
        }

        if ($actor->isOwner()) {
            return;
        }

        if ((int) $target->perumahan_id !== (int) $actor->perumahan_id) {
            abort(403, 'Warga ini berada di perumahan lain.');
        }

        if ($target->role !== User::ROLE_USER) {
            abort(403, 'Admin hanya dapat mensuspend warga biasa di perumahannya.');
        }
    }
}
