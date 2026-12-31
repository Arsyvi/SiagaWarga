<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Perumahan extends Model
{
    protected $table = 'perumahan';

    protected $fillable = [
        'nama',
        'alamat',
        'kota',
    ];

    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'perumahan_id');
    }

    public function emergencies(): HasMany
    {
        return $this->hasMany(Emergency::class, 'perumahan_id');
    }
}
