import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const SKILL_CATEGORIES = [
  'Plumbing',
  'Electrical Work',
  'Carpentry',
  'Tailoring',
  'Graphic Design',
  'Hairdressing & Salon Services',
  'House Cleaning',
  'Moving & Errand Services',
  'Painting',
  'Phone/Laptop Repair',
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'client',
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

  const inputClass = 'mt-1 w-full border border-slate-300 rounded-md px-3 py-2';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white rounded-lg shadow-md p-8 space-y-4"
      >
        <h1 className="text-2xl font-semibold text-slate-800">Create an account</h1>

        {errors.general && (
          <p className="text-red-600 text-sm">{errors.general[0]}</p>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">Name</label>
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            required
            className={inputClass}
          />
          {errors.name && <p className="text-red-600 text-sm">{errors.name[0]}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Email</label>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            required
            className={inputClass}
          />
          {errors.email && <p className="text-red-600 text-sm">{errors.email[0]}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Password</label>
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            required
            minLength={8}
            className={inputClass}
          />
          {errors.password && (
            <p className="text-red-600 text-sm">{errors.password[0]}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">I am a</label>
          <select
            name="role"
            value={form.role}
            onChange={handleChange}
            className={inputClass}
          >
            <option value="client">Client looking to hire</option>
            <option value="worker">Worker looking for jobs</option>
          </select>
        </div>

        {form.role === 'worker' && (
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Skill category
            </label>
            <select
              name="skill_category"
              value={form.skill_category}
              onChange={handleChange}
              required
              className={inputClass}
            >
              <option value="">Select a category</option>
              {SKILL_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            {errors.skill_category && (
              <p className="text-red-600 text-sm">{errors.skill_category[0]}</p>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Preferred language
          </label>
          <select
            name="preferred_language"
            value={form.preferred_language}
            onChange={handleChange}
            className={inputClass}
          >
            <option value="en">English</option>
            <option value="sw">Swahili</option>
            <option value="sheng">Sheng</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-slate-800 text-white rounded-md py-2 font-medium disabled:opacity-50"
        >
          {submitting ? 'Creating account...' : 'Register'}
        </button>

        <p className="text-sm text-slate-600 text-center">
          Already have an account?{' '}
          <Link to="/login" className="text-slate-800 underline">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
