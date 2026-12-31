<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EmergencyResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $authId = $request->user()?->id;

        $respondedByMe = $this->relationLoaded('responses')
            ? $this->responses->contains('user_id', $authId)
            : (bool) ($this->responded_by_me ?? false);

        return [
            'id' => $this->id,
            'category' => $this->category,
            'message' => $this->message,
            'status' => $this->status,
            'is_active' => $this->isActive(),
            'triggered_at' => $this->triggered_at?->toIso8601String(),
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'is_mine' => $authId === $this->user_id,
            'responded_by_me' => $respondedByMe,
            'responses_count' => $this->whenCounted('responses'),
            'user' => $this->whenLoaded('user', fn () => $this->user ? [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'alamat' => $this->user->alamat,
                'phone' => $this->user->phone,
                'role' => $this->user->role,
            ] : null),
            'perumahan' => $this->whenLoaded('perumahan', fn () => $this->perumahan ? [
                'id' => $this->perumahan->id,
                'nama' => $this->perumahan->nama,
                'kota' => $this->perumahan->kota,
            ] : null),
            'resolved_by' => $this->whenLoaded('resolver', fn () => $this->resolver ? [
                'id' => $this->resolver->id,
                'name' => $this->resolver->name,
            ] : null),
            'responders' => $this->whenLoaded('responses', fn () => $this->responses->map(fn ($response) => [
                'id' => $response->id,
                'user_id' => $response->user_id,
                'name' => $response->user?->name,
                'alamat' => $response->user?->alamat,
                'responded_at' => $response->responded_at?->toIso8601String(),
            ])->values()),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
