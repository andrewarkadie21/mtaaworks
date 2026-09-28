<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkerProfile extends Model
{
    protected $fillable = [
        'user_id',
        'bio',
        'skill_category',
        'skills',
        'location',
        'is_available',
    ];

    protected function casts(): array
    {
        return [
            'skills' => 'array',
            'is_available' => 'boolean',
            'trust_score' => 'float',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
