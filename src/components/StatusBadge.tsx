'use client';

import { ExternalLink } from 'lucide-react';

export function CategoryBadge({ code }: { code: string }) {
  const isReview = code === 'REVIEW_REQUIRED';
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 font-mono text-[11px] font-medium border ${
        isReview
          ? 'bg-amber-950/70 text-amber-300 border-amber-800/80'
          : 'bg-slate-800 text-slate-200 border-slate-700'
      }`}
    >
      {code}
    </span>
  );
}

export function InternshipStatusBadge({ status }: { status: string }) {
  const s = status || 'Not checked';
  const color =
    s === 'Open'
      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800/80'
      : s === 'No internship opening found'
      ? 'bg-sky-950/70 text-sky-300 border-sky-800/80'
      : s === 'Unclear / needs verification'
      ? 'bg-amber-950/70 text-amber-300 border-amber-800/80'
      : 'bg-slate-800 text-slate-300 border-slate-700';

  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${color}`}>
      {s}
    </span>
  );
}

export function OutreachStatusBadge({ status }: { status: string }) {
  const s = status || 'Not contacted';
  const color =
    s === 'Replied'
      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800/80'
      : s === 'Email sent' || s === 'LinkedIn message sent'
      ? 'bg-indigo-950/70 text-indigo-300 border-indigo-800/80'
      : s === 'Ready to contact'
      ? 'bg-amber-950/70 text-amber-300 border-amber-800/80'
      : s === 'Move on' || s === 'Closed'
      ? 'bg-slate-800/70 text-slate-400 border-slate-700'
      : 'bg-slate-800 text-slate-200 border-slate-700';

  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${color}`}>
      {s}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const p = priority || 'Medium';
  const color =
    p === 'High'
      ? 'bg-rose-950/70 text-rose-300 border-rose-800/80'
      : p === 'Medium'
      ? 'bg-amber-950/70 text-amber-300 border-amber-800/80'
      : 'bg-slate-800 text-slate-300 border-slate-700';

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
  if (!url) return <span className="text-slate-500">—</span>;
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
      className={`inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 hover:underline ${className}`}
      title={trimmed}
    >
      <span className="truncate max-w-[200px]">{display}</span>
      <ExternalLink className="h-3 w-3 shrink-0" />
    </a>
  );
}
