'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  UserCheck,
  Clock,
  Ban,
  CalendarPlus,
} from 'lucide-react';
import type { CompanyRecord } from '@/types/crm';
import { getLocalDateString } from '@/lib/dates';
import {
  CategoryBadge,
  OutreachStatusBadge,
  PriorityBadge,
  SafeExternalLink,
} from '@/components/StatusBadge';
import { CompanyDetailDrawer } from '@/components/CompanyDetailDrawer';

type QueueTab = 'due_today' | 'overdue' | 'upcoming' | 'move_on_suggested' | 'stopped';

function FollowUpsContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as QueueTab) || 'due_today';
  const [tab, setTab] = useState<QueueTab>(initialTab);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [counts, setCounts] = useState<Record<QueueTab, number>>({
    due_today: 0,
    overdue: 0,
    upcoming: 0,
    move_on_suggested: 0,
    stopped: 0,
  });
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const paramTab = searchParams.get('tab') as QueueTab | null;
    if (paramTab) setTab(paramTab);
  }, [searchParams]);

  async function loadAllQueues() {
    setLoading(true);
    try {
      const today = getLocalDateString();
      const res = await fetch(`/api/companies?today=${today}&sortBy=nextFollowUpDate&sortDir=asc`);
      const json = await res.json();
      const all: CompanyRecord[] = json.companies || [];

      const nextCounts: Record<QueueTab, number> = {
        due_today: 0,
        overdue: 0,
        upcoming: 0,
        move_on_suggested: 0,
        stopped: 0,
      };

      const filtered: CompanyRecord[] = [];

      for (const c of all) {
        const fu = c.computedFollowUp;
        if (!fu) continue;

        if (fu.isDueToday) nextCounts.due_today++;
        if (fu.isOverdue) nextCounts.overdue++;
        if (fu.nextFollowUpDate && fu.nextFollowUpDate > today) nextCounts.upcoming++;
        if (fu.moveOnSuggested) nextCounts.move_on_suggested++;
        if (
          fu.followUpStatus === 'Reply received - stop' ||
          fu.followUpStatus === 'No response - move on' ||
          fu.followUpStatus === 'Closed'
        ) {
          nextCounts.stopped++;
        }

        const matches =
          (tab === 'due_today' && fu.isDueToday) ||
          (tab === 'overdue' && fu.isOverdue) ||
          (tab === 'upcoming' && Boolean(fu.nextFollowUpDate && fu.nextFollowUpDate > today)) ||
          (tab === 'move_on_suggested' && fu.moveOnSuggested) ||
          (tab === 'stopped' &&
            (fu.followUpStatus === 'Reply received - stop' ||
              fu.followUpStatus === 'No response - move on' ||
              fu.followUpStatus === 'Closed'));

        if (matches) filtered.push(c);
      }

      setCounts(nextCounts);
      setCompanies(filtered);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllQueues();
  }, [tab]);

  async function handleQuickAction(
    company: CompanyRecord,
    action: 'fu1' | 'fu2' | 'replied' | 'confirm_move_on'
  ) {
    setBusyId(company.id);
    try {
      const today = getLocalDateString();
      if (action === 'confirm_move_on') {
        await fetch(`/api/companies/${company.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            outreachStatus: 'Move on',
            outcome: 'No response - move on',
            followUpStatus: 'No response - move on',
            _today: today,
          }),
        });
      } else {
        const map = {
          fu1: {
            activityType: 'Follow-up 1 sent',
            channel: 'Email',
            activitySummary: 'Follow-up 1 sent manually from Follow-Up Manager.',
            replyStatus: 'No reply yet',
          },
          fu2: {
            activityType: 'Follow-up 2 sent',
            channel: 'Email',
            activitySummary: 'Follow-up 2 sent manually from Follow-Up Manager.',
            replyStatus: 'No reply yet',
          },
          replied: {
            activityType: 'Reply received',
            channel: 'Email',
            activitySummary: 'Reply received — reminders stopped.',
            replyStatus: 'Positive reply',
          },
        };
        await fetch(`/api/companies/${company.id}/activities`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            activityDate: today,
            ...map[action],
            _today: today,
          }),
        });
      }
      await loadAllQueues();
    } finally {
      setBusyId(null);
    }
  }

  const tabs: Array<{ id: QueueTab; label: string; icon: typeof CalendarClock }> = [
    { id: 'due_today', label: 'Due Today', icon: CalendarClock },
    { id: 'overdue', label: 'Overdue', icon: AlertTriangle },
    { id: 'upcoming', label: 'Upcoming (+7d / +14d)', icon: Clock },
    { id: 'move_on_suggested', label: 'Confirm Move On', icon: Ban },
    { id: 'stopped', label: 'Replied / Stopped / Closed', icon: UserCheck },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Follow-Up Manager</h1>
          <p className="text-sm text-neutral-400">
            Manual outreach queues using your local timezone ({getLocalDateString()}). Default cadence: Follow-up 1 at +7 days, Follow-up 2 at +14 days; stops immediately on reply.
          </p>
        </div>
        <a
          href={`/api/export/ics?scope=followups&today=${getLocalDateString()}`}
          className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-900"
        >
          <CalendarPlus className="h-3.5 w-3.5 text-neutral-300" />
          Export Follow-Ups (.ics)
        </a>
      </div>

      {/* Queue Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-800 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-white text-black font-semibold'
                  : 'border border-neutral-800 bg-neutral-950 text-neutral-300 hover:bg-neutral-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              <span
                className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-neutral-900 text-neutral-300'
                }`}
              >
                {counts[t.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Queue List */}
      {loading ? (
        <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-10 text-center text-sm text-neutral-400">
          Loading follow-up queues...
        </div>
      ) : companies.length === 0 ? (
        <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-10 text-center text-sm text-neutral-500">
          No companies in this queue right now.
        </div>
      ) : (
        <div className="space-y-2.5">
          {companies.map((c) => {
            const fu = c.computedFollowUp!;
            const isBusy = busyId === c.id;
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-950 p-4 sm:flex-row sm:items-center"
              >
                <div
                  onClick={() => setSelectedId(c.id)}
                  className="cursor-pointer space-y-1"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white hover:underline">
                      {c.companyName}
                    </span>
                    <CategoryBadge code={c.categoryCode} />
                    <PriorityBadge priority={c.priority} />
                    <OutreachStatusBadge status={c.outreachStatus} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-400">
                    <span>
                      First contact: <strong className="text-neutral-200">{c.firstContactDate || '—'}</strong>
                    </span>
                    <span>
                      FU1: <strong className="text-neutral-200">{c.followUp1Due || '—'}</strong> ({fu.followUp1Status})
                    </span>
                    <span>
                      FU2: <strong className="text-neutral-200">{c.followUp2Due || '—'}</strong> ({fu.followUp2Status})
                    </span>
                    <span>
                      State: <strong className="text-neutral-200">{fu.followUpStatus}</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400">
                    <span>
                      Contact: {c.contactName || c.recommendedContactRole || 'See guidance'}
                    </span>
                    {c.websiteUrl && <SafeExternalLink url={c.websiteUrl} />}
                    {fu.isOverdue && (
                      <span className="font-semibold text-rose-400">
                        {fu.daysOverdue} day(s) overdue
                      </span>
                    )}
                    {fu.moveOnSuggested && (
                      <span className="font-semibold text-amber-400">
                        7+ days past FU2 — awaiting your move-on confirmation
                      </span>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {fu.moveOnSuggested && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleQuickAction(c, 'confirm_move_on')}
                      className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50"
                    >
                      Confirm Move On
                    </button>
                  )}
                  {fu.followUp1Status !== 'Sent' &&
                    fu.followUpStatus !== 'Reply received - stop' &&
                    fu.followUpStatus !== 'No response - move on' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickAction(c, 'fu1')}
                        className="inline-flex items-center gap-1 rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Log FU1 Sent
                      </button>
                    )}
                  {fu.followUp1Status === 'Sent' &&
                    fu.followUp2Status !== 'Sent' &&
                    fu.followUpStatus !== 'Reply received - stop' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickAction(c, 'fu2')}
                        className="inline-flex items-center gap-1 rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Log FU2 Sent
                      </button>
                    )}
                  {fu.followUpStatus !== 'Reply received - stop' &&
                    fu.followUpStatus !== 'No response - move on' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickAction(c, 'replied')}
                        className="inline-flex items-center gap-1 rounded border border-emerald-800 bg-emerald-950/70 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/70"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Log Reply
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className="rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
                  >
                    Open Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CompanyDetailDrawer
        companyId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={loadAllQueues}
      />
    </div>
  );
}

export default function FollowUpsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-neutral-400">Loading...</div>}>
      <FollowUpsContent />
    </Suspense>
  );
}
