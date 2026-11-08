import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Alert, AuthLayout, Button, Field } from '../components/ui';
import GoogleSignIn, { OrDivider } from '../components/GoogleSignIn';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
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
      const data = await login(form);
      navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setErrors(err.errors || { general: [err.message] });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Karibu tena" subtitle="Log in to find trusted help or your next job in the mtaa.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate={false}>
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