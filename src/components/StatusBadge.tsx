'use client';

import { ExternalLink } from 'lucide-react';

export function CategoryBadge({ code }: { code: string }) {
  const isReview = code === 'REVIEW_REQUIRED';
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 font-mono text-[11px] font-medium border ${
        isReview
          ? 'bg-amber-950/60 text-amber-300 border-amber-800/70'
          : 'bg-neutral-900 text-neutral-200 border-neutral-800'
      }`}
    >
      {code}
    </span>
  );
}

export function InternshipStatusBadge({ status }: { status: string }) {
  const s = status || 'Not checked';
  const dotColor =
    s === 'Open'
      ? 'bg-emerald-400'
      : s === 'No internship opening found'
      ? 'bg-sky-400'
      : s === 'Unclear / needs verification'
      ? 'bg-amber-400'
      : 'bg-neutral-500';

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-950 px-2.5 py-0.5 text-xs font-medium text-neutral-200">
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {s}
    </span>
  );
}

export function OutreachStatusBadge({ status }: { status: string }) {
  const s = status || 'Not contacted';
  const dotColor =
    s === 'Replied'
      ? 'bg-emerald-400'
      : s === 'Email sent' || s === 'LinkedIn message sent'
      ? 'bg-sky-400'
      : s === 'Ready to contact'
      ? 'bg-amber-400'
      : s === 'Move on' || s === 'Closed'
      ? 'bg-neutral-600'
      : 'bg-neutral-400';

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-950 px-2.5 py-0.5 text-xs font-medium text-neutral-200">
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {s}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const p = priority || 'Medium';
  const color =
    p === 'High'
      ? 'text-rose-400 border-rose-900/80 bg-rose-950/40'
      : p === 'Medium'
      ? 'text-amber-300 border-amber-900/80 bg-amber-950/40'
      : 'text-neutral-400 border-neutral-800 bg-neutral-950';

  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${color}`}>
      {p}
    </span>
  );
}

export function SafeExternalLink({
  url,
  label,
  className = '',
}: {
  url: string | null | undefined;
  label?: string;
  className?: string;
}) {
  if (!url) return <span className="text-neutral-600">—</span>;
  const trimmed = url.trim();
  const isSafe = trimmed.startsWith('http://') || trimmed.startsWith('https://');
  if (!isSafe) {
    return (
      <span className="text-xs text-rose-400" title="Invalid URL">
        {trimmed}
      </span>
    );
  }
  const display =
    label ||
    trimmed.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 42);

  return (
    <a
      href={trimmed}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center gap-1 text-neutral-200 hover:text-white hover:underline ${className}`}
      title={trimmed}
    >
      <span className="truncate max-w-[200px]">{display}</span>
      <ExternalLink className="h-3 w-3 shrink-0 text-neutral-400" />
    </a>
  );
}
