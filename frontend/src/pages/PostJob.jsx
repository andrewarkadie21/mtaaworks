import { useEffect, useState } from 'react';
import { ArrowLeft, Banknote, FileText, Languages, MapPin, Send, Sparkles } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../lib/api';

const fieldClass =
  'min-h-12 w-full rounded-xl border border-[#e7e2d9] bg-white px-4 text-base text-[#1c1917] placeholder:text-[#a8a29e] transition-colors focus:border-[#0f5132] focus:outline-2 focus:outline-[#0f5132]/20';

function FieldError({ children }) {
  return <p className="mt-1 text-sm text-[#b42318]">{children}</p>;
}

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
  // null while loading, [] if the list could not be loaded (the page then shows a text box instead)
  const [areas, setAreas] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .areas()
      .then((data) => active && setAreas(data.areas))
      .catch(() => active && setAreas([]));
    return () => {
      active = false;
    };
  }, []);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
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

  return (
    <div className="min-h-svh bg-[#faf7f2] px-4 py-5 text-[#1c1917] sm:px-6 sm:py-8">
      <main className="mx-auto w-full max-w-2xl">
        <Link
          to="/dashboard"
          className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#57534e] transition-colors hover:bg-[#e3efe8] hover:text-[#0f5132] focus-visible:outline-2 focus-visible:outline-[#0f5132]"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to dashboard
        </Link>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#e7e2d9] bg-white p-5 shadow-[0_8px_30px_rgba(28,25,23,0.05)] sm:p-8"
        >
          <header className="flex items-start gap-3 border-b border-[#e7e2d9] pb-6">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#0f5132] text-white">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#0f5132]">Find local help</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Post a job</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
                Describe what you need in your own words. English, Swahili or Sheng is fine.
              </p>
            </div>
          </header>

          {errors.general && (
            <p role="alert" className="mt-5 rounded-xl border border-[#b42318]/30 bg-[#b42318]/10 px-4 py-3 text-sm text-[#b42318]">
              {errors.general[0]}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-5">
            <div>
              <label htmlFor="title" className="flex items-center gap-2 text-sm font-semibold text-[#1c1917]">
                <FileText className="size-4 text-[#0f5132]" aria-hidden="true" />
                What do you need?
              </label>
              <input
                id="title"
                type="text"
                name="title"
                value={form.title}
                onChange={handleChange}
                required
                placeholder="e.g. Fix a leaking kitchen tap"
                className={`${fieldClass} mt-2`}
              />
              {errors.title && <FieldError>{errors.title[0]}</FieldError>}
            </div>

            <div>
              <label htmlFor="description" className="text-sm font-semibold text-[#1c1917]">
                Tell us more
              </label>
              <textarea
                id="description"
                name="description"
                value={form.description}
                onChange={handleChange}
                required
                rows={5}
                placeholder="Add useful details so the right person can help you."
                className={`${fieldClass} mt-2 resize-y py-3`}
              />
              {errors.description && <FieldError>{errors.description[0]}</FieldError>}
            </div>

            <div>
              <label htmlFor="language" className="flex items-center gap-2 text-sm font-semibold text-[#1c1917]">
                <Languages className="size-4 text-[#0f5132]" aria-hidden="true" />
                Language you wrote in
              </label>
              <select id="language" name="language" value={form.language} onChange={handleChange} className={`${fieldClass} mt-2`}>
                <option value="en">English</option>
                <option value="sw">Swahili</option>
                <option value="sheng">Sheng / mixed</option>
              </select>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="location" className="flex items-center gap-2 text-sm font-semibold text-[#1c1917]">
                  <MapPin className="size-4 text-[#0f5132]" aria-hidden="true" />
                  Location <span className="font-normal text-[#a8a29e]">(helps find the closest workers)</span>
                </label>
                {areas && areas.length > 0 ? (
                  <select id="location" name="location" value={form.location} onChange={handleChange} className={`${fieldClass} mt-2`}>
                    <option value="">Choose your area</option>
                    {areas.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="location"
                    type="text"
                    name="location"
                    value={form.location}
                    onChange={handleChange}
                    placeholder="Estate or area"
                    className={`${fieldClass} mt-2`}
                  />
                )}
                {errors.location && <FieldError>{errors.location[0]}</FieldError>}
              </div>

              <div>
                <label htmlFor="budget" className="flex items-center gap-2 text-sm font-semibold text-[#1c1917]">
                  <Banknote className="size-4 text-[#0f5132]" aria-hidden="true" />
                  Budget in KES <span className="font-normal text-[#a8a29e]">(optional)</span>
                </label>
                <input id="budget" type="number" name="budget" min="0" value={form.budget} onChange={handleChange} placeholder="e.g. 1500" className={`${fieldClass} mt-2`} />
                {errors.budget && <FieldError>{errors.budget[0]}</FieldError>}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-5 font-semibold text-white transition-colors hover:bg-[#0b3f27] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f5132] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-4" aria-hidden="true" />
              {submitting ? 'Posting and matching...' : 'Post job'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
