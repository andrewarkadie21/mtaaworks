import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Wrench } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Alert, Button, Field } from './ui';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let scriptPromise;
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = SCRIPT_SRC;
      el.async = true;
      el.onload = resolve;
      el.onerror = () => {
        scriptPromise = undefined;
        reject(new Error('Could not load Google sign-in.'));
      };
      document.head.appendChild(el);
    });
  }
  return scriptPromise;
}

const CHOICES = [
  { value: 'client', title: 'I need help', description: 'Hire a trusted local worker', Icon: Search },
  { value: 'worker', title: 'I offer a skill', description: 'Get jobs from neighbours', Icon: Wrench },
];

/**
 * "Continue with Google" button.
 * Existing accounts are logged in straight away. A brand-new Google user is asked
 * whether they are a client or a worker before the account is created.
 */
export default function GoogleSignIn({ defaultRole = 'client' }) {
  const { finishGoogleLogin } = useAuth();
  const navigate = useNavigate();
  const buttonRef = useRef(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // { credential, name, email }
  const [role, setRole] = useState(defaultRole);
  const [skill, setSkill] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [busy, setBusy] = useState(false);

  function done(data) {
    finishGoogleLogin(data);
    navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
  }

  async function onCredential(response) {
    setError('');
    try {
      const data = await api.googleAuth({ credential: response.credential });
      if (data.status === 'needs_signup') {
        setPending({ credential: response.credential, name: data.name, email: data.email });
      } else {
        done(data);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  // The latest callback is kept in a ref so Google's one-time initialize() never goes stale.
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;

  useEffect(() => {
    if (!CLIENT_ID || pending) return undefined;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !buttonRef.current) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (r) => callbackRef.current(r),
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: Math.min(buttonRef.current.offsetWidth || 320, 400),
        });
      })
      .catch((err) => setError(err.message));

    return () => {
      cancelled = true;
    };
  }, [pending]);

  async function createAccount(e) {
    e.preventDefault();
    setFieldError('');
    setError('');
    setBusy(true);
    try {
      const data = await api.googleAuth({
        credential: pending.credential,
        role,
        skill_category: role === 'worker' ? skill : undefined,
      });
      done(data);
    } catch (err) {
      if (err.errors?.skill_category) setFieldError(err.errors.skill_category[0]);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!CLIENT_ID) return null;

  if (pending) {
    return (
      <form onSubmit={createAccount} className="flex flex-col gap-5">
        <div>
          <p className="text-lg font-semibold text-ink">Welcome, {pending.name.split(' ')[0]}!</p>
          <p className="mt-1 text-sm text-muted">
            One more step to create your account for <span className="font-semibold text-ink">{pending.email}</span>.
          </p>
        </div>

        {error && <Alert>{error}</Alert>}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold text-ink">What brings you here?</legend>
          <div className="grid grid-cols-2 gap-3">
            {CHOICES.map(({ value, title, description, Icon }) => (
              <label
                key={value}
                className="flex cursor-pointer flex-col gap-2 rounded-2xl border-2 border-line bg-surface p-4 transition-colors has-checked:border-brand has-checked:bg-brand-soft has-focus-visible:outline-2 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  name="google_role"
                  value={value}
                  checked={role === value}
                  onChange={() => setRole(value)}
                  className="sr-only"
                />
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-brand-fg">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="font-semibold text-ink">{title}</span>
                <span className="text-sm text-muted">{description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {role === 'worker' && (
          <Field
            label="Your skill"
            type="text"
            name="skill_category"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            placeholder="e.g. plumbing, electrical, cleaning"
            required
            error={fieldError}
          />
        )}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'Creating account...' : 'Create my account'}
        </Button>
        <button
          type="button"
          onClick={() => {
            setPending(null);
            setError('');
          }}
          className="text-center text-sm font-semibold text-muted underline-offset-4 hover:underline"
        >
          Use a different account
        </button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert>{error}</Alert>}
      <div ref={buttonRef} className="flex min-h-11 w-full justify-center" />
    </div>
  );
}

export function OrDivider() {
  if (!CLIENT_ID) return null;
  return (
    <div className="flex items-center gap-3 text-sm text-muted" role="separator">
      <span className="h-px flex-1 bg-line" />
      or
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
