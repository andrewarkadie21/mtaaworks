<?php

namespace App\Http\Controllers;

use App\Services\LocationService;

class AreaController extends Controller
{
    public function index(LocationService $locations)
    {
        return response()->json(['areas' => $locations->names()]);
    }
}
