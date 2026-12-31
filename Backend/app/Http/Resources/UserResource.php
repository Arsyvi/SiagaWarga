<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nik' => $this->nik,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'alamat' => $this->alamat,
            'role' => $this->role,
            'perumahan_id' => $this->perumahan_id,
            'panic_message' => $this->panic_message,
            'is_suspended' => $this->isSuspended(),
            'suspended_until' => $this->suspended_until?->toIso8601String(),
            'suspension_reason' => $this->isSuspended() ? $this->suspension_reason : null,
            'perumahan' => $this->whenLoaded('perumahan', fn () => $this->perumahan ? [
                'id' => $this->perumahan->id,
                'nama' => $this->perumahan->nama,
                'alamat' => $this->perumahan->alamat,
                'kota' => $this->perumahan->kota,
            ] : null),
            'emergencies_count' => $this->whenCounted('emergencies'),
            'active_emergencies_count' => $this->whenCounted('active_emergencies'),
            'last_emergency_at' => $this->emergencies_max_triggered_at
                ? \Illuminate\Support\Carbon::parse($this->emergencies_max_triggered_at)->toIso8601String()
                : null,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
