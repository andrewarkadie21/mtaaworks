import { Briefcase, CalendarCheck, Home, LogOut, Search, ShieldCheck, User, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Logo } from '../components/ui';

function TrustBadge({ score }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-ink">
      <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
      Trust score {score ?? 0}
    </span>
  );
}

function BottomNav({ isWorker }) {
  const items = [
    { label: 'Home', Icon: Home, active: true },
    { label: isWorker ? 'Find work' : 'Find help', Icon: isWorker ? Briefcase : Search },
    { label: 'Bookings', Icon: CalendarCheck },
    { label: 'Profile', Icon: User },
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {items.map(({ label, Icon, active }) => (
          <li key={label} className="flex-1">
            <span
              aria-current={active ? 'page' : undefined}
              aria-disabled={active ? undefined : true}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                active ? 'text-brand' : 'text-muted/60'
              }`}
            >
              <Icon className="size-6" aria-hidden="true" />
              {label}
              {!active && <span className="sr-only">(coming soon)</span>}
            </span>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const isWorker = user?.role === 'worker';
  const firstName = user?.name?.split(' ')[0];

  return (
    <div className="min-h-svh bg-bg pb-24 md:pb-8">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3">
          <Logo />
          <Button variant="ghost" onClick={logout} className="px-3 text-sm">
            <LogOut className="size-4" aria-hidden="true" />
            Log out
          </Button>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-6">
        <section aria-labelledby="greeting">
          <p className="text-muted">Habari,</p>
          <h1 id="greeting" className="text-3xl font-bold tracking-tight text-ink">
            {firstName}
          </h1>
        </section>

        {isWorker && user?.worker_profile ? (
          <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center gap-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <Wrench className="size-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-semibold text-ink">{user.name}</h2>
                <p className="capitalize text-muted">{user.worker_profile.skill_category}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <TrustBadge score={user.worker_profile.trust_score} />
              <span className="text-sm text-muted">Get vouched by neighbours to raise your score.</span>
            </div>
          </section>
        ) : (
          <section className="flex flex-col gap-4 rounded-2xl bg-brand p-5 text-brand-fg">
            <h2 className="text-xl font-bold text-balance">What do you need done today?</h2>
            <p className="opacity-90 text-pretty">
              Find plumbers, electricians, cleaners and more — vouched for by people in your mtaa.
            </p>
          </section>
        )}

        <section aria-labelledby="next-steps" className="flex flex-col gap-3">
          <h2 id="next-steps" className="font-semibold text-ink">
            Next steps
          </h2>
          <ul className="flex flex-col gap-3">
            {(isWorker
              ? ['Add a photo and your area', 'Ask 3 clients to vouch for you', 'Set your availability']
              : ['Add your estate or area', 'Browse workers near you', 'Book your first job']
            ).map((step, i) => (
              <li
                key={step}
                className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-surface px-4"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                  {i + 1}
                </span>
                <span className="text-ink">{step}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <BottomNav isWorker={isWorker} />
    </div>
  );
}
