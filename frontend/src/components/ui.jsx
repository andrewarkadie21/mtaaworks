import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Hammer } from 'lucide-react';

export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight">
      <Hammer className="size-6 text-brand" aria-hidden="true" />
      <span>
        <span className="text-brand">Mtaa</span>
        <span className="text-ink">Works</span>
      </span>
    </Link>
  );
}

export function Button({ className = '', variant = 'primary', ...props }) {
  const variants = {
    // Amber call-to-action, same as the landing page buttons
    primary: 'bg-[#e8a94d] text-[#17372d] hover:bg-[#f2bd68]',
    // Solid green, for secondary actions
    brand: 'bg-brand text-brand-fg hover:bg-brand-hover',
    ghost: 'bg-transparent text-ink hover:bg-brand-soft',
    outline: 'border border-line bg-surface text-ink hover:bg-brand-soft',
  };
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Field({ label, error, as = 'input', children, ...props }) {
  const id = useId();
  const errorId = `${id}-error`;
  const Control = as;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <Control
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink placeholder:text-muted focus:border-brand focus:outline-2 focus:outline-brand/30 aria-invalid:border-danger"
        {...props}
      >
        {children}
      </Control>
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Alert({ children }) {
  return (
    <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
      {children}
    </p>
  );
}

export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="theme-light min-h-svh bg-[#cfe3d3] p-2 sm:p-3 md:p-5">
      <div className="relative flex min-h-[calc(100svh-1rem)] flex-col overflow-hidden rounded-[22px] bg-[#183f35] sm:min-h-[calc(100svh-1.5rem)] sm:rounded-[28px] md:min-h-[calc(100svh-2.5rem)]">
        <div className="absolute inset-0" aria-hidden="true">
          {/* Same photo as the landing page: frontend/public/hero-field.jpg. If it is missing, the green shows instead. */}
          <img
            src="/hero-field.jpg"
            alt=""
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className="h-full w-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(8,39,31,.95)_5%,rgba(20,73,56,.78)_45%,rgba(19,52,40,.5)_100%)]" />
        </div>

        <header className="relative px-3 pt-3 sm:px-4 sm:pt-5 md:px-8 md:pt-6">
          <div className="inline-flex rounded-full bg-[#f7f7f0] px-5 py-3 shadow-sm">
            <Logo />
          </div>
        </header>

        <main className="relative flex flex-1 items-start justify-center px-3 py-8 sm:px-4 md:items-center md:py-10">
          <div className="w-full max-w-md rounded-3xl bg-[#f7f7f0] p-6 shadow-xl sm:p-8">
            <h1 className="text-3xl font-semibold tracking-tight text-balance text-ink">{title}</h1>
            {subtitle && <p className="mt-2 text-muted text-pretty">{subtitle}</p>}
            <div className="mt-8">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
