import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const CLIENT = [
  {
    title: 'Posting a job',
    body: [
      'Choose Post a job and describe what you need in your own words. English, Kiswahili and Sheng all work. We read it, work out the skill you need, and show you trusted people for it.',
    ],
  },
  {
    title: 'Choosing someone',
    body: [
      'Matches are ordered by how well they fit your job and then by trust score. Open a profile from the match list or the Workers page to see who has vouched for them and what past clients said.',
      'Press Request on the person you want. They will accept or decline, and you will see the answer under Bookings.',
    ],
  },
  {
    title: 'Rating and vouching',
    body: [
      'Once a job is marked complete, rate the worker from Bookings. If you were happy, you can also vouch for them. A vouch says you trust this person, and it raises their trust score.',
      'Be honest. Ratings and vouches are what the next client relies on.',
    ],
  },
  {
    title: 'What the trust score means',
    body: [
      'It runs from 0 to 1. New workers start near the middle and move up as they are rated well and vouched for by people who are themselves trusted. A vouch from a community figure counts for the most.',
    ],
  },
];

const WORKER = [
  {
    title: 'Getting requests',
    body: [
      'Keep yourself marked as available on your Home page or Profile, and make sure your skill and area are filled in. Clients are matched to workers who are available and fit the job.',
      'New requests appear on your Home page and in the bell at the top. Accept the ones you can do, or decline politely so the client can ask someone else.',
    ],
  },
  {
    title: 'Finishing a job',
    body: ['When the work is done, mark it complete under Bookings. The client can then rate you, and that is what builds your score.'],
  },
  {
    title: 'Vouching for other workers',
    body: [
      'After you complete your first job you can vouch for other workers from their profile. You can give up to 3 vouches a day, one per person, and never for yourself.',
      'Only vouch for people you have really seen work. If a group of people only vouch for each other, the system notices and the administrators can review it.',
    ],
  },
  {
    title: 'What the trust score means',
    body: [
      'It runs from 0 to 1. Good ratings raise it, and so do vouches, especially from people who are trusted themselves. It starts near the middle and takes a few jobs to move.',
    ],
  },
];

export default function UserHelp() {
  const { user } = useAuth();
  const sections = user?.role === 'worker' ? WORKER : CLIENT;

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Help</h1>
        <p className="mt-1 text-muted">How MtaaWorks works for {user?.role === 'worker' ? 'workers' : 'clients'}.</p>
      </header>

      {sections.map((section) => (
        <section key={section.title} className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-semibold text-ink">{section.title}</h2>
          <div className="mt-2 flex flex-col gap-2 text-sm leading-relaxed text-muted">
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}

      <p className="text-sm text-muted">
        To change your details or password, go to <Link to="/dashboard/profile" className="font-semibold text-brand">My profile</Link>.
      </p>
    </div>
  );
}
