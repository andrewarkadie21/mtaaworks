import { SKILLS } from '../lib/skills';

/**
 * Select-only skill choice: one button per listed skill, styled like the
 * language buttons. `onChange` receives a normal change event, so it plugs
 * into the same handleChange the other form fields use.
 */
export default function SkillPicker({ label = 'Your skill', name = 'skill_category', value, onChange, error }) {
  const current = (value || '').toLowerCase();

  return (
    <fieldset className="flex flex-col gap-2" aria-invalid={error ? true : undefined}>
      <legend className="mb-1.5 text-sm font-semibold text-ink">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {SKILLS.map((skill, index) => (
          <label
            key={skill}
            className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface px-3 py-2 text-center text-sm font-semibold text-ink transition-colors has-checked:border-brand has-checked:bg-brand has-checked:text-brand-fg has-focus-visible:outline-2 has-focus-visible:outline-brand"
          >
            <input
              type="radio"
              name={name}
              value={skill}
              checked={current === skill.toLowerCase()}
              onChange={onChange}
              required={index === 0}
              className="sr-only"
            />
            {skill}
          </label>
        ))}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </fieldset>
  );
}
