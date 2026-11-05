import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Alert, Button, Field } from '../components/ui';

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
          <Field label="Location" name="location" value={form.location} onChange={handleChange} placeholder="Estate or area" error={errors.location?.[0]} />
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
      await api.changePassword(form);
      setForm(empty);
      setSaved(true);
    } catch (err) {
      setErrors(err.errors && Object.keys(err.errors).length > 0 ? err.errors : { general: [err.message] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-bold text-ink">Change password</h2>

      {errors.general && <Alert>{errors.general[0]}</Alert>}
      {saved && <Success>Password updated. Other devices have been signed out.</Success>}

      <Field label="Current password" type="password" name="current_password" autoComplete="current-password" value={form.current_password} onChange={handleChange} required error={errors.current_password?.[0]} />
      <Field label="New password" type="password" name="password" autoComplete="new-password" minLength={8} value={form.password} onChange={handleChange} required placeholder="At least 8 characters" error={errors.password?.[0]} />
      <Field label="Confirm new password" type="password" name="password_confirmation" autoComplete="new-password" minLength={8} value={form.password_confirmation} onChange={handleChange} required />

      <Button type="submit" variant="brand" disabled={saving} className="w-full">
        {saving ? 'Updating...' : 'Update password'}
      </Button>
    </form>
  );
}

export default function Profile() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Profile</h1>
        <p className="mt-1 text-muted">Keep your details up to date.</p>
      </header>
      <DetailsForm />
      <PasswordForm />
    </div>
  );
}