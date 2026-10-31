import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Hammer } from 'lucide-react';

export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2 font-bold text-lg text-ink">
      <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-brand-fg">
        <Hammer className="size-5" aria-hidden="true" />
      </span>
      MtaaWorks
    </Link>
  );
}

export function Button({ className = '', variant = 'primary', ...props }) {
  const variants = {
    primary: 'bg-brand text-brand-fg hover:bg-brand-hover',
    ghost: 'bg-transparent text-ink hover:bg-brand-soft',
    outline: 'border border-line bg-surface text-ink hover:bg-brand-soft',
  };
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 ${variants[variant]} ${className}`}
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
    <div className="flex min-h-svh flex-col bg-bg">
      <header className="px-5 pt-6 md:px-8">
        <Logo />
      </header>
      <main className="flex flex-1 items-start justify-center px-5 py-8 md:items-center">
        <div className="w-full max-w-md">
          <h1 className="text-3xl font-bold tracking-tight text-balance text-ink">{title}</h1>
          {subtitle && <p className="mt-2 text-muted text-pretty">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
