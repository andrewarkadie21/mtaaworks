<?php

// How workers inside a matched skill category are ranked for a client's job.
// combined score = trust_weight * trust + proximity_weight * proximity
// proximity = exp(-distance_km / distance_scale_km), so it is 1.0 at 0 km and falls smoothly.
return [
    'trust_weight' => 0.6,
    'proximity_weight' => 0.4,
    'distance_scale_km' => 8,

    // Workers further than this are left out when someone closer is available.
    'max_radius_km' => 25,

    // Proximity given to a worker whose area is unknown (a small penalty, not a rejection).
    'unknown_proximity' => 0.3,

    'per_category' => 5,
];
