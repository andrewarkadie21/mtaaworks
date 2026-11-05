<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
class Review extends Model
{
    protected $fillable = [
        'booking_id',
        'reviewer_id',
        'reviewed_user_id',
        'rating',
        'comment',
    ];
}