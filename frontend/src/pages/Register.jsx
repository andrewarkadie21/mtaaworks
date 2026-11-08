import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Search, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Alert, AuthLayout, Button, Field } from '../components/ui';
import GoogleSignIn, { OrDivider } from '../components/GoogleSignIn';

const ROLES = [
  { value: 'client', title: 'I need help', description: 'Hire a trusted local worker', Icon: Search },
  { value: 'worker', title: 'I offer a skill', description: 'Get jobs from neighbours', Icon: Wrench },
];

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'sw', label: 'Kiswahili' },
  { value: 'sheng', label: 'Sheng' },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'worker' ? 'worker' : 'client';

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: initialRole,
    skill_category: '',
    preferred_language: 'en',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);

    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setErrors(err.errors || { general: [err.message] });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Join MtaaWorks" subtitle="Connect with trusted people in your neighbourhood.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {errors.general && <Alert>{errors.general[0]}</Alert>}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold text-ink">What brings you here?</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLES.map(({ value, title, description, Icon }) => (
              <label
                key={value}
                className="flex cursor-pointer flex-col gap-2 rounded-2xl border-2 border-line bg-surface p-4 transition-colors has-checked:border-brand has-checked:bg-brand-soft has-focus-visible:outline-2 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={form.role === value}
                  onChange={handleChange}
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

        <Field
          label="Full name"
          type="text"
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={handleChange}
          required
          error={errors.name?.[0]}
        />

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
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          required
          minLength={8}
          placeholder="At least 8 characters"
          error={errors.password?.[0]}
        />

        {form.role === 'worker' && (
          <Field
            label="Your skill"
            type="text"
            name="skill_category"
            value={form.skill_category}
            onChange={handleChange}
            placeholder="e.g. plumbing, electrical, cleaning"
            required
            error={errors.skill_category?.[0]}
          />
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold text-ink">Preferred language</legend>
          <div className="flex gap-2">
            {LANGUAGES.map(({ value, label }) => (
              <label
                key={value}
                className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-ink transition-colors has-checked:border-brand has-checked:bg-brand has-checked:text-brand-fg has-focus-visible:outline-2 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  name="preferred_language"
                  value={value}
                  checked={form.preferred_language === value}
                  onChange={handleChange}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <Button type="submit" disabled={submitting} className="mt-2 w-full">
          {submitting ? 'Creating account...' : 'Create account'}
        </Button>

        <OrDivider />
        <GoogleSignIn defaultRole={form.role} />

        <p className="text-center text-muted">
          {'Already have an account? '}
          <Link to="/login" className="font-semibold text-brand underline-offset-4 hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
