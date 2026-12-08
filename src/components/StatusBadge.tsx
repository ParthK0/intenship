'use client';

import { ExternalLink } from 'lucide-react';

export function CategoryBadge({ code }: { code: string }) {
  const isReview = code === 'REVIEW_REQUIRED';
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
        isReview
          ? 'bg-amber-100 text-amber-800 border border-amber-200'
          : 'bg-slate-100 text-slate-700 border border-slate-200'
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
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : s === 'No internship opening found'
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : s === 'Unclear / needs verification'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';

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
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : s === 'Email sent' || s === 'LinkedIn message sent'
      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
      : s === 'Ready to contact'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : s === 'Move on' || s === 'Closed'
      ? 'bg-slate-100 text-slate-500 border-slate-200'
      : 'bg-slate-50 text-slate-700 border-slate-200';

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
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : p === 'Medium'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';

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
  if (!url) return <span className="text-slate-400">—</span>;
  const trimmed = url.trim();
  const isSafe = trimmed.startsWith('http://') || trimmed.startsWith('https://');
  if (!isSafe) {
    return (
      <span className="text-xs text-rose-600" title="Invalid URL">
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
      className={`inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 hover:underline ${className}`}
      title={trimmed}
    >
      <span className="truncate max-w-[200px]">{display}</span>
      <ExternalLink className="h-3 w-3 shrink-0" />
    </a>
  );
}

