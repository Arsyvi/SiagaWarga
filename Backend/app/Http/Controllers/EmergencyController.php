<?php

namespace App\Http\Controllers;

use App\Http\Resources\EmergencyResource;
use App\Models\Emergency;
use App\Models\EmergencyResponse;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EmergencyController extends Controller
{
    /**
     * Panggilan darurat yang masih aktif di perumahan pengguna (untuk polling ringan).
     */
    public function active(Request $request)
    {
        $user = $request->user();

        $emergencies = Emergency::query()
            ->where('perumahan_id', $user->perumahan_id)
            ->where('status', Emergency::STATUS_ACTIVE)
            ->with(['user', 'perumahan'])
            ->withCount('responses')
            ->withExists(['responses as responded_by_me' => fn ($q) => $q->where('user_id', $user->id)])
            ->orderByDesc('triggered_at')
            ->orderByDesc('id')
            ->get();

        return EmergencyResource::collection($emergencies);
    }

    /**
     * Riwayat panggilan darurat di perumahan pengguna.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $perPage = min(max((int) $request->query('per_page', 15), 1), 50);
        $scope = (string) $request->query('scope', 'all');

        $query = Emergency::query()
            ->where('perumahan_id', $user->perumahan_id)
            ->with(['user', 'perumahan', 'resolver'])
            ->withCount('responses')
            ->withExists(['responses as responded_by_me' => fn ($q) => $q->where('user_id', $user->id)]);

        if ($scope === 'mine') {
            $query->where('user_id', $user->id);
        } elseif ($scope === 'others') {
            $query->where('user_id', '!=', $user->id);
        }

        $paginator = $query->orderByDesc('triggered_at')->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'data' => EmergencyResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'has_more' => $paginator->hasMorePages(),
            ],
        ]);
    }

    /**
     * Kirim panggilan darurat (panic button).
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'category' => ['required', 'string', Rule::in(Emergency::CATEGORIES)],
            'message' => ['nullable', 'string', 'max:500'],
        ], [
            'category.required' => 'Pilih jenis darurat terlebih dahulu.',
            'category.in' => 'Jenis darurat tidak dikenali.',
            'message.max' => 'Pesan darurat maksimal 500 karakter.',
        ]);

        if ($user->isSuspended()) {
            $until = $user->suspended_until->copy()->timezone('Asia/Jakarta')->format('d-m-Y H:i');

            return response()->json([
                'message' => "Akun Anda sedang disuspend sampai {$until} WIB. Anda belum dapat menggunakan tombol darurat.",
                'code' => 'SUSPENDED',
                'suspended_until' => $user->suspended_until->toIso8601String(),
                'suspension_reason' => $user->suspension_reason,
            ], 403);
        }

        if (! $user->perumahan_id) {
            return response()->json([
                'message' => 'Akun Anda belum terdaftar di perumahan mana pun.',
            ], 422);
        }

        $existing = $user->activeEmergency();
        if ($existing) {
            $existing->load(['user', 'perumahan'])->loadCount('responses');

            return response()->json([
                'message' => 'Masih ada panggilan darurat yang aktif.',
                'code' => 'ACTIVE_EMERGENCY',
                'emergency' => new EmergencyResource($existing),
            ], 409);
        }

        $message = trim((string) ($data['message'] ?? ''));
        if ($message === '') {
            $message = trim((string) ($user->panic_message ?? ''));
        }
        if ($message === '') {
            $message = Emergency::defaultMessage($data['category']);
        }

        $emergency = Emergency::create([
            'user_id' => $user->id,
            'perumahan_id' => $user->perumahan_id,
            'category' => $data['category'],
            'message' => $message,
            'status' => Emergency::STATUS_ACTIVE,
            'triggered_at' => now(),
        ]);

        $emergency->load(['user', 'perumahan'])->loadCount('responses');

        return (new EmergencyResource($emergency))->response()->setStatusCode(201);
    }

    public function show(Request $request, Emergency $emergency): EmergencyResource
    {
        $this->ensureSamePerumahan($request->user(), $emergency);

        return new EmergencyResource($this->loadDetail($emergency));
    }

    /**
     * Warga menekan "Saya Datang" untuk membantu korban.
     */
    public function respond(Request $request, Emergency $emergency)
    {
        $user = $request->user();
        $this->ensureSamePerumahan($user, $emergency);

        if (! $emergency->isActive()) {
            return response()->json(['message' => 'Panggilan darurat ini sudah selesai.'], 422);
        }

        if ($emergency->user_id === $user->id) {
            return response()->json(['message' => 'Ini panggilan darurat Anda sendiri.'], 422);
        }

        EmergencyResponse::firstOrCreate(
            ['emergency_id' => $emergency->id, 'user_id' => $user->id],
            ['responded_at' => now()],
        );

        return new EmergencyResource($this->loadDetail($emergency));
    }

    public function cancelRespond(Request $request, Emergency $emergency)
    {
        $user = $request->user();
        $this->ensureSamePerumahan($user, $emergency);

        if (! $emergency->isActive()) {
            return response()->json(['message' => 'Panggilan darurat ini sudah selesai.'], 422);
        }

        $emergency->responses()->where('user_id', $user->id)->delete();

        return new EmergencyResource($this->loadDetail($emergency));
    }

    /**
     * Akhiri panggilan darurat (oleh korban sendiri atau pengurus perumahan).
     */
    public function resolve(Request $request, Emergency $emergency)
    {
        $user = $request->user();
        $this->ensureSamePerumahan($user, $emergency);

        if (! $emergency->isActive()) {
            return response()->json(['message' => 'Panggilan darurat ini sudah selesai.'], 422);
        }

        if ($emergency->user_id !== $user->id && ! $user->isStaff()) {
            return response()->json([
                'message' => 'Hanya korban atau pengurus perumahan yang dapat mengakhiri panggilan ini.',
            ], 403);
        }

        $emergency->update([
            'status' => Emergency::STATUS_RESOLVED,
            'resolved_at' => now(),
            'resolved_by' => $user->id,
        ]);

        return new EmergencyResource($this->loadDetail($emergency));
    }

    private function ensureSamePerumahan(User $user, Emergency $emergency): void
    {
        if (! $user->perumahan_id || (int) $user->perumahan_id !== (int) $emergency->perumahan_id) {
            abort(403, 'Anda tidak dapat mengakses panggilan darurat dari perumahan lain.');
        }
    }

    private function loadDetail(Emergency $emergency): Emergency
    {
        return $emergency->fresh()
            ->load([
                'user',
                'perumahan',
                'resolver',
                'responses' => fn ($q) => $q->with('user')->orderBy('responded_at'),
            ])
            ->loadCount('responses');
    }
}
