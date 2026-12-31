<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PerumahanResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nama' => $this->nama,
            'alamat' => $this->alamat,
            'kota' => $this->kota,
            'users_count' => $this->whenCounted('users'),
            'emergencies_count' => $this->whenCounted('emergencies'),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
