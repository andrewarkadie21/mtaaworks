<?php

namespace App\Support;

use Closure;

/**
 * The fixed list of skills a worker can offer.
 *
 * These are the same ten categories the ML matching service ranks, so a worker's
 * skill always lines up with the category a job is matched to.
 */
final class SkillCategories
{
    public const ALL = [
        'Carpentry',
        'Electrical Work',
        'Graphic Design',
        'Hairdressing & Salon Services',
        'House Cleaning',
        'Moving & Errand Services',
        'Painting',
        'Phone/Laptop Repair',
        'Plumbing',
        'Tailoring',
    ];

    /** The listed spelling of a skill (case-insensitive), or null if it is not on the list. */
    public static function normalize(?string $value): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        foreach (self::ALL as $skill) {
            if (strcasecmp(trim($value), $skill) === 0) {
                return $skill;
            }
        }

        return null;
    }

    /** Validation rule: the value must be one of the listed skills. */
    public static function rule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_string($value) || self::normalize($value) === null) {
                $fail('Choose one of the listed skills.');
            }
        };
    }
}
