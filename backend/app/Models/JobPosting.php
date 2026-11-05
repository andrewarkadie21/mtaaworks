<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class JobPosting extends Model
{
    protected $fillable = [
        'client_id',
        'title',
        'description',
        'skill_category',
        'language',
        'location',
        'budget',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class, 'job_posting_id');
    }
}