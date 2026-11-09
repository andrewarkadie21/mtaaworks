import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Alert, Button, Field } from '../components/ui';
import AreaSelect from '../components/AreaSelect';
import { Avatar, AvailabilityChip, Location, formatDate } from '../components/WorkerBits';

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'sw', label: 'Kiswahili' },
  { value: 'sheng', label: 'Sheng' },
];

function Success({ children }) {
  return (
    <p role="status" className="rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-brand">
      {children}
    </p>
  );
}

function DetailsForm() {
  const { user, updateUser } = useAuth();
  const isWorker = user.role === 'worker';
  const profile = user.worker_profile;

  const [form, setForm] = useState({
    name: user.name || '',
    email: user.email || '',
    phone: user.phone || '',
    preferred_language: user.preferred_language || 'en',
    skill_category: profile?.skill_category || '',
    location: profile?.location || '',
    bio: profile?.bio || '',
    is_available: Boolean(profile?.is_available),
  });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setSaved(false);
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setSaved(false);
    setSaving(true);

    const payload = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      preferred_language: form.preferred_language,
    };

    if (isWorker) {
      payload.skill_category = form.skill_category;
      payload.location = form.location;
      payload.bio = form.bio;
      payload.is_available = form.is_available;
    }

    try {
      const updated = await api.updateProfile(payload);
      updateUser(updated);
      setSaved(true);
    } catch (err) {
      setErrors(err.errors && Object.keys(err.errors).length > 0 ? err.errors : { general: [err.message] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-bold text-ink">Personal details</h2>

      {errors.general && <Alert>{errors.general[0]}</Alert>}
      {saved && <Success>Your details have been saved.</Success>}

      <Field label="Full name" name="name" value={form.name} onChange={handleChange} required error={errors.name?.[0]} />
      <Field label="Email" type="email" name="email" value={form.email} onChange={handleChange} required error={errors.email?.[0]} />
      <Field label="Phone" type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="e.g. 0712 345 678" error={errors.phone?.[0]} />

      <Field label="Preferred language" as="select" name="preferred_language" value={form.preferred_language} onChange={handleChange} error={errors.preferred_language?.[0]}>
        {LANGUAGES.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Field>

      {isWorker && (
        <>
          <Field label="Your skill" name="skill_category" value={form.skill_category} onChange={handleChange} required placeholder="e.g. plumbing" error={errors.skill_category?.[0]} />
          <AreaSelect label="Location" name="location" value={form.location} onChange={handleChange} error={errors.location?.[0]} />
          <Field label="About you" as="textarea" name="bio" rows={4} value={form.bio} onChange={handleChange} placeholder="Tell clients about your experience." error={errors.bio?.[0]} />

          <label className="flex min-h-12 items-center gap-3 text-ink">
            <input
              type="checkbox"
              name="is_available"
              checked={form.is_available}
              onChange={handleChange}
              className="size-5 accent-[#0f5132]"
            />
            <span className="font-semibold">I am available for work</span>
          </label>
        </>
      )}

      <Button type="submit" variant="brand" disabled={saving} className="w-full">
        {saving ? 'Saving...' : 'Save changes'}
      </Button>
    </form>
  );
}

function PasswordForm() {
  const { user, updateUser } = useAuth();
  const needsSetup = user && !user.has_password;
  const empty = { current_password: '', password: '', password_confirmation: '' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    setSaved(false);
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setSaved(false);
    setSaving(true);

    try {
      if (needsSetup) {
        const updated = await api.setPassword({ password: form.password, password_confirmation: form.password_confirmation });
        updateUser(updated);
      } else {
        await api.changePassword(form);
      }
      setForm(empty);
      setSaved(needsSetup ? 'set' : true);
    } catch (err) {
      setErrors(err.errors && Object.keys(err.errors).length > 0 ? err.errors : { general: [err.message] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-ink">{needsSetup ? 'Set a password' : 'Change password'}</h2>
        {needsSetup && (
          <p className="mt-1 text-sm text-muted">
            You signed up with Google. Add a password if you also want to log in with your email.
          </p>
        )}
      </div>

      {errors.general && <Alert>{errors.general[0]}</Alert>}
      {saved && <Success>{saved === 'set' ? 'Password set. You can now log in with your email too.' : 'Password updated. Other devices have been signed out.'}</Success>}

      {!needsSetup && (
        <Field label="Current password" type="password" name="current_password" autoComplete="current-password" value={form.current_password} onChange={handleChange} required error={errors.current_password?.[0]} />
      )}
      <Field label="New password" type="password" name="password" autoComplete="new-password" minLength={8} value={form.password} onChange={handleChange} required placeholder="At least 8 characters" error={errors.password?.[0]} />
      <Field label="Confirm new password" type="password" name="password_confirmation" autoComplete="new-password" minLength={8} value={form.password_confirmation} onChange={handleChange} required />

      <Button type="submit" variant="brand" disabled={saving} className="w-full">
        {saving ? 'Saving...' : needsSetup ? 'Set password' : 'Update password'}
      </Button>
    </form>
  );
}

function TwoFactorCard() {
  const { user, updateUser } = useAuth();
  const on = Boolean(user.two_factor_enabled);
  const isAdmin = user.role === 'admin';
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);

  async function toggle(e) {
    e.preventDefault();
    setError('');
    setSaved('');
    setBusy(true);
    try {
      const updated = await api.setTwoFactor({ enabled: !on, password });
      updateUser(updated);
      setPassword('');
      setSaved(on ? 'Email code turned off.' : 'Email code turned on. We will email you a code each time you log in.');
    } catch (err) {
      setError(err.errors?.password?.[0] || err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={toggle} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Login code by email</h2>
          <p className="mt-1 text-sm text-muted">
            A 6-digit code is emailed to you each time you log in with your password, so a stolen password is not enough.
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${on || isAdmin ? 'bg-brand-soft text-brand' : 'bg-bg text-muted'}`}
        >
          {on || isAdmin ? 'On' : 'Off'}
        </span>
      </div>

      {error && <Alert>{error}</Alert>}
      {saved && <Success>{saved}</Success>}

      {isAdmin ? (
        <p className="text-sm text-muted">This is always on for administrator accounts.</p>
      ) : !user.has_password ? (
        <p className="text-sm text-muted">Set a password above first. Google sign-in already has its own protection.</p>
      ) : (
        <>
          <Field
            label="Your password"
            type="password"
            name="two_factor_password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" variant="brand" disabled={busy} className="w-full">
            {busy ? 'Saving...' : on ? 'Turn off' : 'Turn on'}
          </Button>
        </>
      )}
    </form>
  );
}

function Header() {
  const { user } = useAuth();
  const isWorker = user.role === 'worker';
  const profile = user.worker_profile;

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start gap-4">
        <Avatar name={user.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{user.name}</h1>
          <p className="break-all text-muted">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
              {isWorker ? 'Worker' : 'Client'}
            </span>
            {isWorker && profile?.skill_category && (
              <span className="text-sm capitalize text-muted">{profile.skill_category}</span>
            )}
            {isWorker && <Location>{profile?.location}</Location>}
            {isWorker && <AvailabilityChip available={Boolean(profile?.is_available)} />}
          </div>
        </div>

        {isWorker && (
          <div className="rounded-2xl bg-accent-soft px-5 py-3 text-center">
            <p className="flex items-center justify-center gap-1.5 text-2xl font-bold tabular-nums text-ink">
              <ShieldCheck className="size-5 text-accent" aria-hidden="true" />
              {Number(profile?.trust_score ?? 0).toFixed(2)}
            </p>
            <p className="text-xs text-muted">
              Trust score, {profile?.vouch_count ?? 0} {profile?.vouch_count === 1 ? 'vouch' : 'vouches'}
            </p>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {isWorker ? (
          <Link
            to={`/dashboard/workers/${user.id}`}
            className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-brand hover:bg-brand-soft"
          >
            See how clients see you
          </Link>
        ) : (
          <Link
            to="/post-job"
            className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-brand hover:bg-brand-soft"
          >
            Post a job
          </Link>
        )}
        {user.created_at && (
          <span className="inline-flex min-h-11 items-center text-sm text-muted">Member since {formatDate(user.created_at)}</span>
        )}
      </div>
    </section>
  );
}

export default function Profile() {
  const { user } = useAuth();
  const isWorker = user.role === 'worker';

  return (
    <div className="flex flex-col gap-6">
      <Header />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DetailsForm />
        </div>

        <div className="flex flex-col gap-6">
          <PasswordForm />
          <TwoFactorCard />

          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-semibold text-ink">{isWorker ? 'Raising your trust score' : 'Looking after your account'}</h2>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-muted">
              {isWorker ? (
                <>
                  <li>Finish the jobs you accept. Each good rating counts.</li>
                  <li>Ask clients you have worked for to vouch for you.</li>
                  <li>Keep your skill, area and bio up to date so clients can find you.</li>
                </>
              ) : (
                <>
                  <li>Use a password you do not use anywhere else.</li>
                  <li>Rate and vouch after each finished job, it helps the next client.</li>
                  <li>Changing your password signs out your other devices.</li>
                </>
              )}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
