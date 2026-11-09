<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class LoginCodeMail extends Mailable
{
    public function __construct(
        public string $name,
        public string $code,
        public int $minutes,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your MtaaWorks login code: '.$this->code);
    }

    public function content(): Content
    {
        $name = e($this->name);
        $code = e($this->code);

        return new Content(htmlString: <<<HTML
<div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#1b2a24">
  <h2 style="margin:0 0 12px">Hi {$name},</h2>
  <p>Use this code to finish logging in to MtaaWorks:</p>
  <p style="font-size:34px;letter-spacing:8px;font-weight:bold;margin:20px 0">{$code}</p>
  <p>It expires in {$this->minutes} minutes. If you did not try to log in, ignore this email and consider changing your password.</p>
  <p style="color:#6b7a73;font-size:13px">MtaaWorks never asks you to share this code with anyone.</p>
</div>
HTML);
    }
}
