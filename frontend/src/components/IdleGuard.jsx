import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

// Keep these in step with backend/config/security.php.
const IDLE_MINUTES = { admin: 15, default: 30 };
const WARN_SECONDS = 60;
const PING_EVERY_MS = 5 * 60 * 1000;
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];

/**
 * Logs the person out after a period with no activity. One minute before, a dialog
 * asks "Still there?". While it is open only the button counts as activity.
 */
export default function IdleGuard({ role, onTimeout }) {
  const limitMs = (role === 'admin' ? IDLE_MINUTES.admin : IDLE_MINUTES.default) * 60 * 1000;
  const lastActivity = useRef(Date.now());
  const lastPing = useRef(Date.now());
  const warning = useRef(false);
  const timeoutRef = useRef(onTimeout);
  timeoutRef.current = onTimeout;
  const [secondsLeft, setSecondsLeft] = useState(null);

  function ping() {
    lastPing.current = Date.now();
    // Tells the server this session is still in use (any request except the notification check counts).
    api.me().catch(() => {});
  }

  useEffect(() => {
    function onActivity() {
      if (warning.current) return;
      const now = Date.now();
      lastActivity.current = now;
      if (now - lastPing.current > PING_EVERY_MS) ping();
    }

    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));

    const timer = setInterval(() => {
      const left = limitMs - (Date.now() - lastActivity.current);

      if (left <= 0) {
        clearInterval(timer);
        timeoutRef.current();
      } else if (left <= WARN_SECONDS * 1000) {
        warning.current = true;
        setSecondsLeft(Math.ceil(left / 1000));
      }
    }, 1000);

    return () => {
      clearInterval(timer);
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
    };
  }, [limitMs]);

  function stay() {
    lastActivity.current = Date.now();
    warning.current = false;
    setSecondsLeft(null);
    ping();
  }

  if (secondsLeft === null) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="idle-title"
        className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-xl"
      >
        <h2 id="idle-title" className="text-xl font-bold text-ink">
          Still there?
        </h2>
        <p className="mt-2 text-muted">
          For your safety we log you out when the app is idle. You will be signed out in{' '}
          <span className="font-semibold text-ink">{secondsLeft}</span> {secondsLeft === 1 ? 'second' : 'seconds'}.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            autoFocus
            onClick={stay}
            className="min-h-11 flex-1 rounded-xl bg-brand px-4 font-semibold text-brand-fg transition-colors hover:bg-brand-hover"
          >
            Stay signed in
          </button>
          <button
            type="button"
            onClick={() => timeoutRef.current()}
            className="min-h-11 flex-1 rounded-xl border border-line px-4 font-semibold text-ink transition-colors hover:bg-bg"
          >
            Log out now
          </button>
        </div>
      </div>
    </div>
  );
}
