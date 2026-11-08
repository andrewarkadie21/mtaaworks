import { Link } from 'react-router-dom';

const SECTIONS = [
  {
    title: 'Reading the Overview',
    body: [
      'Each card compares this day, week or month with the one before it. The percentage is the change; a plain 0% means nothing changed and "Nothing earlier to compare with" means the earlier period was empty.',
      'The chart shows one measure at a time. Use Show table if you want the exact figures.',
    ],
  },
  {
    title: 'Reading Analytics',
    body: [
      'Acceptance rate is accepted requests out of all requests a worker has answered. Completion rate is finished jobs out of accepted ones.',
      'A skill marked Needs more workers has more jobs than workers offering it. That is where recruiting helps most.',
      'Trust scores run from 0 to 1. Most new workers start near 0.5 and move as they are rated and vouched for.',
    ],
  },
  {
    title: 'Suspending someone',
    body: [
      'Open Users, find the person and choose Suspend. Give a reason that only admins can see.',
      'They are signed out and cannot log in, workers disappear from search, pending requests to them are cancelled, and their vouches stop counting. Reinstate brings it all back.',
    ],
  },
  {
    title: 'Community figures',
    body: [
      'A community figure is someone the neighbourhood already trusts, such as a chair of a residents association or a respected fundi. Their vouches carry the most weight and anchor everyone else\'s trust score.',
      'Verify someone only after you have checked who they are. Use Users, then Verify as community figure.',
    ],
  },
  {
    title: 'Watching for vouch rings',
    body: [
      'Vouch activity marks vouches that go both ways as Mutual. A few are normal. Many in a tight group, all new, is worth investigating before they lift each other\'s scores.',
    ],
  },
  {
    title: 'Adding another administrator',
    body: [
      'Administrators are created from the server so nobody can promote themselves. Run this in the backend folder, then follow the prompt:',
    ],
    code: 'php artisan mtaaworks:make-admin person@example.com',
  },
];

export default function AdminHelp() {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Help</h1>
        <p className="mt-1 text-muted">What the numbers mean and how to look after the community.</p>
      </header>

      {SECTIONS.map((section) => (
        <section key={section.title} className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-semibold text-ink">{section.title}</h2>
          <div className="mt-2 flex flex-col gap-2 text-sm leading-relaxed text-muted">
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          {section.code && (
            <pre className="mt-3 overflow-x-auto rounded-xl bg-bg px-4 py-3 text-sm text-ink">
              <code>{section.code}</code>
            </pre>
          )}
        </section>
      ))}

      <p className="text-sm text-muted">
        Need to change your own details or password? Go to <Link to="/admin/settings" className="font-semibold text-brand">Settings</Link>.
      </p>
    </div>
  );
}
