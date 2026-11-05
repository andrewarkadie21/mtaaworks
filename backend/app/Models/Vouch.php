<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Vouch extends Model
{
    protected $fillable = [
        'voucher_id',
        'vouched_user_id',
        'weight',
        'relationship_note',
    ];

    public function voucher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voucher_id');
    }

    public function vouchedUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'vouched_user_id');
    }
}