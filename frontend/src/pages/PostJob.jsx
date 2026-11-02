import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../lib/api';

export default function PostJob() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    description: '',
    language: 'en',
    location: '',
    budget: '',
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

    const payload = {
      title: form.title,
      description: form.description,
      language: form.language,
      location: form.location.trim() === '' ? null : form.location.trim(),
      budget: form.budget === '' ? null : Number(form.budget),
    };

    try {
      const job = await api.createJob(payload);
      navigate(`/jobs/${job.id}/matches`);
    } catch (err) {
      const hasFieldErrors = err.errors && Object.keys(err.errors).length > 0;
      setErrors(hasFieldErrors ? err.errors : { general: [err.message] });
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass = 'mt-1 w-full border border-slate-300 rounded-md px-3 py-2';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-8">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white rounded-lg shadow-md p-8 space-y-4"
      >
        <h1 className="text-2xl font-semibold text-slate-800">Post a job</h1>
        <p className="text-sm text-slate-500">
          Describe what you need in your own words. English, Swahili or Sheng is fine.
        </p>

        {errors.general && (
          <p className="text-red-600 text-sm">{errors.general[0]}</p>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">Title</label>
          <input
            type="text"
            name="title"
            value={form.title}
            onChange={handleChange}
            required
            className={inputClass}
          />
          {errors.title && <p className="text-red-600 text-sm">{errors.title[0]}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            What do you need done?
          </label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            required
            rows={4}
            className={inputClass}
          />
          {errors.description && (
            <p className="text-red-600 text-sm">{errors.description[0]}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Language you wrote in
          </label>
          <select
            name="language"
            value={form.language}
            onChange={handleChange}
            className={inputClass}
          >
            <option value="en">English</option>
            <option value="sw">Swahili</option>
            <option value="sheng">Sheng / mixed</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Location (optional)
          </label>
          <input
            type="text"
            name="location"
            value={form.location}
            onChange={handleChange}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Budget in KES (optional)
          </label>
          <input
            type="number"
            name="budget"
            min="0"
            value={form.budget}
            onChange={handleChange}
            className={inputClass}
          />
          {errors.budget && <p className="text-red-600 text-sm">{errors.budget[0]}</p>}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-slate-800 text-white rounded-md py-2 font-medium disabled:opacity-50"
        >
          {submitting ? 'Posting and matching...' : 'Post job'}
        </button>

        <p className="text-sm text-slate-600 text-center">
          <Link to="/dashboard" className="underline">
            Back to dashboard
          </Link>
        </p>
      </form>
    </div>
  );
}
