import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Alert, AuthLayout, Button, Field } from '../components/ui';
import GoogleSignIn, { OrDivider } from '../components/GoogleSignIn';

const NOTICES = {
  idle: 'You were signed out because the app was idle. Please log in again.',
  expired: 'Your session ended. Please log in again.',
};

function CodeStep({ challenge, email, onDone, onBack }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const data = await api.verifyLogin({ challenge, code });
      onDone(data);
    } catch (err) {
      setError(err.errors?.code?.[0] || err.message);
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError('');
    setInfo('');
    try {
      await api.resendLoginCode(challenge);
      setInfo('A new code is on its way.');
      setCooldown(60);
    } catch (err) {
      setError(err.errors?.code?.[0] || err.message);
    }
  }

  return (
    <AuthLayout title="Check your email" subtitle={`We sent a 6-digit code to ${email}. It expires in 10 minutes.`}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        {error && <Alert>{error}</Alert>}
        {info && (
          <p role="status" className="rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-brand">
            {info}
          </p>
        )}

        <Field
          label="Login code"
          type="text"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          required
          autoFocus
          placeholder="123456"
        />

        <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
          {busy ? 'Checking...' : 'Verify and log in'}
        </Button>

        <div className="flex items-center justify-between text-sm">
          <button type="button" onClick={onBack} className="font-semibold text-muted underline-offset-4 hover:underline">
            Back to log in
          </button>
          <button
            type="button"
            onClick={resend}
            disabled={cooldown > 0}
            className="font-semibold text-brand underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}

export default function Login() {
  const { login, finishLogin } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [challenge, setChallenge] = useState(null); // { challenge, email }

  const reason = new URLSearchParams(window.location.search).get('reason');
  const notice = NOTICES[reason];

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function enter(data) {
    finishLogin(data);
    navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);

    try {
      const data = await login(form);
      if (data.status === 'two_factor_required') {
        setChallenge({ challenge: data.challenge, email: data.email });
      } else {
        navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
      }
    } catch (err) {
      setErrors(err.errors && Object.keys(err.errors).length > 0 ? err.errors : { general: [err.message] });
    } finally {
      setSubmitting(false);
    }
  }

  if (challenge) {
    return (
      <CodeStep
        challenge={challenge.challenge}
        email={challenge.email}
        onDone={enter}
        onBack={() => {
          setChallenge(null);
          setForm({ ...form, password: '' });
        }}
      />
    );
  }

  return (
    <AuthLayout title="Karibu tena" subtitle="Log in to find trusted help or your next job in the mtaa.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate={false}>
        {notice && !errors.general && (
          <p role="status" className="rounded-xl border border-line bg-bg px-4 py-3 text-sm text-ink">
            {notice}
          </p>
        )}
        {errors.general && <Alert>{errors.general[0]}</Alert>}

        <Field
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          onChange={handleChange}
          required
          error={errors.email?.[0]}
        />

        <Field
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
          required
          error={errors.password?.[0]}
        />

        <Button type="submit" disabled={submitting} className="mt-2 w-full">
          {submitting ? 'Logging in...' : 'Log in'}
        </Button>

        <OrDivider />
        <GoogleSignIn />

        <p className="text-center text-muted">
          {"Don't have an account? "}
          <Link to="/register" className="font-semibold text-brand underline-offset-4 hover:underline">
            Create one
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
