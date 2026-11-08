import { MapPin, ShieldCheck, Star } from 'lucide-react';

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function formatDate(value) {
  return value
    ? new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
}

export function timeAgo(value) {
  if (!value) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} d ago`;
  return formatDate(value);
}

export function Avatar({ name, size = 'md' }) {
  const sizes = { md: 'size-12 text-base', lg: 'size-16 text-xl' };
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand ${sizes[size]}`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function TrustScore({ score }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink">
      <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
      {Number(score ?? 0).toFixed(2)}
    </span>
  );
}

export function Stars({ rating }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`size-4 ${n <= Math.round(rating) ? 'fill-accent text-accent' : 'text-line'}`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export function Location({ children }) {
  if (!children) return null;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted">
      <MapPin className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}

export function AvailabilityChip({ available }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        available ? 'bg-brand-soft text-brand' : 'bg-bg text-muted'
      }`}
    >
      {available ? 'Available' : 'Not available now'}
    </span>
  );
}
