<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Emergency extends Model
{
    public const STATUS_ACTIVE = 'active';

    public const STATUS_RESOLVED = 'resolved';

    public const CATEGORIES = ['keamanan', 'kebakaran', 'medis', 'lainnya'];

    public const DEFAULT_MESSAGES = [
        'keamanan' => 'Tolong! Ada bahaya keamanan di rumah saya. Mohon segera datang!',
        'kebakaran' => 'Tolong! Terjadi kebakaran di rumah saya. Mohon segera bantu!',
        'medis' => 'Tolong! Ada keadaan darurat medis di rumah saya. Mohon segera bantu!',
        'lainnya' => 'Tolong! Saya butuh bantuan darurat. Mohon segera datang ke rumah saya!',
    ];

    protected $fillable = [
        'user_id',
        'perumahan_id',
        'category',
        'message',
        'status',
        'triggered_at',
        'resolved_at',
        'resolved_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'triggered_at' => 'datetime',
            'resolved_at' => 'datetime',
        ];
    }

    public static function defaultMessage(string $category): string
    {
        return self::DEFAULT_MESSAGES[$category] ?? self::DEFAULT_MESSAGES['lainnya'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function perumahan(): BelongsTo
    {
        return $this->belongsTo(Perumahan::class, 'perumahan_id');
    }

    public function resolver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolved_by');
    }

    public function responses(): HasMany
    {
        return $this->hasMany(EmergencyResponse::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_ACTIVE);
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }
}
