<?php

namespace App\Http\Controllers;

use App\Models\JobPosting;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class JobPostingController extends Controller
{
    public function index()
    {
        return JobPosting::where('status', 'open')->latest()->paginate(20);
    }

    public function mine(Request $request)
    {
        return JobPosting::where('client_id', $request->user()->id)->latest()->get();
    }

    public function show(JobPosting $job)
    {
        return $job;
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->role === 'client', 403, 'Only clients can post jobs.');

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:2000'],
            'language' => ['nullable', Rule::in(['en', 'sw', 'sheng'])],
            'location' => ['nullable', 'string', 'max:255'],
            'budget' => ['nullable', 'numeric', 'min:0'],
        ]);

        $job = JobPosting::create([
            'client_id' => $request->user()->id,
            'title' => $data['title'],
            'description' => $data['description'],
            'language' => $data['language'] ?? 'en',
            'location' => $data['location'] ?? null,
            'budget' => $data['budget'] ?? null,
        ]);

        return response()->json($job, 201);
    }
}
