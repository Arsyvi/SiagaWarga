<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_OWNER = 'owner';

    public const ROLE_ADMIN = 'admin';

    public const ROLE_USER = 'user';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'perumahan_id',
        'nik',
        'name',
        'email',
        'phone',
        'password',
        'alamat',
        'role',
        'panic_message',
        'suspended_until',
        'suspension_reason',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'suspended_until' => 'datetime',
        ];
    }

    public function perumahan(): BelongsTo
    {
        return $this->belongsTo(Perumahan::class, 'perumahan_id');
    }

    public function emergencies(): HasMany
    {
        return $this->hasMany(Emergency::class);
    }

    public function emergencyResponses(): HasMany
    {
        return $this->hasMany(EmergencyResponse::class);
    }

    public function reportsReceived(): HasMany
    {
        return $this->hasMany(UserReport::class, 'reported_user_id');
    }

    public function isOwner(): bool
    {
        return $this->role === self::ROLE_OWNER;
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    /**
     * Ketua RT (role admin) dan owner sama-sama boleh mengakses fitur pengurus.
     */
    public function isStaff(): bool
    {
        return in_array($this->role, [self::ROLE_ADMIN, self::ROLE_OWNER], true);
    }

    public function isSuspended(): bool
    {
        return $this->suspended_until !== null && $this->suspended_until->isFuture();
    }

    public function activeEmergency(): ?Emergency
    {
        return $this->emergencies()
            ->where('status', Emergency::STATUS_ACTIVE)
            ->latest('triggered_at')
            ->first();
    }

    /**
     * Muat relasi perumahan + statistik pemakaian panic button.
     */
    public function loadResidentStats(): static
    {
        return $this->load('perumahan')
            ->loadCount([
                'emergencies',
                'emergencies as active_emergencies_count' => fn ($q) => $q->where('status', Emergency::STATUS_ACTIVE),
            ])
            ->loadMax('emergencies', 'triggered_at');
    }
}
