'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  Clock,
  Check,
  Flame,
  RefreshCw,
} from 'lucide-react';
import type { CompanyRecord } from '@/types/crm';
import { DROPDOWNS, EMPLOYEE_BAND_OPTIONS } from '@/lib/constants';
import { getLocalDateString } from '@/lib/dates';
import {
  CategoryBadge,
  OutreachStatusBadge,
  PriorityBadge,
  SafeExternalLink,
} from '@/components/StatusBadge';
import { CompanyDetailDrawer } from '@/components/CompanyDetailDrawer';

interface FocusData {
  today: string;
  overdueList: Array<CompanyRecord & { daysOverdue: number }>;
  dueTodayList: CompanyRecord[];
  moveOnSuggestedList: Array<CompanyRecord & { moveOnEligibleDate: string | null }>;
  upcomingDeadlines: Array<{
    companyId: string;
    companyName: string;
    categoryCode: string;
    jobId?: string;
    roleTitle: string;
    deadline: string;
    daysLeft: number;
    jobUrl: string | null;
    applicationStatus?: string;
  }>;
  reviewRequiredList: CompanyRecord[];
  highPriorityReadyList: CompanyRecord[];
}

export default function FocusPage() {
  const [data, setData] = useState<FocusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [triageEdits, setTriageEdits] = useState<
    Record<string, { country: string; employeeBand: string; categoryCode: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  async function loadFocus() {
    setLoading(true);
    try {
      const res = await fetch(`/api/focus?today=${getLocalDateString()}`);
      const json: FocusData = await res.json();
      setData(json);
      const initTriage: Record<
        string,
        { country: string; employeeBand: string; categoryCode: string }
      > = {};
      for (const c of json.reviewRequiredList || []) {
        initTriage[c.id] = {
          country: c.country || '',
          employeeBand: c.employeeBand || '',
          categoryCode: c.categoryCode || 'REVIEW_REQUIRED',
        };
      }
      setTriageEdits(initTriage);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFocus();
  }, []);

  async function saveTriage(companyId: string) {
    const edits = triageEdits[companyId];
    if (!edits) return;
    setSavingId(companyId);
    try {
      const payload: Record<string, unknown> = {
        country: edits.country || null,
        employeeBand: edits.employeeBand || null,
        _today: getLocalDateString(),
      };
      if (edits.categoryCode && edits.categoryCode !== 'REVIEW_REQUIRED') {
        payload.categoryCode = edits.categoryCode;
      }
      await fetch(`/api/companies/${companyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      await loadFocus();
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Today&apos;s Focus</h1>
          <p className="text-sm text-neutral-400">
            Daily execution queue: overdue/due follow-ups, 7-day deadlines,{' '}
            <code className="font-mono text-xs text-amber-300">REVIEW_REQUIRED</code> triage, and high-priority prospects.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/api/export/ics?scope=all&today=${getLocalDateString()}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-900"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-neutral-300" />
            Export Calendar (.ics)
          </a>
          <button
            type="button"
            onClick={loadFocus}
            className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-10 text-center text-sm text-neutral-400">
          Loading daily focus...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 1. Follow-ups Due & Overdue */}
          <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-white">
                Follow-Ups Due & Overdue (
                {(data?.overdueList.length ?? 0) + (data?.dueTodayList.length ?? 0)})
              </h2>
            </div>

            {data &&
            data.overdueList.length === 0 &&
            data.dueTodayList.length === 0 ? (
              <div className="rounded border border-neutral-800 bg-black p-4 text-xs text-neutral-500">
                No follow-ups due or overdue today.
              </div>
            ) : (
              <div className="divide-y divide-neutral-800">
                {data?.overdueList.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-2.5 hover:bg-neutral-900"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{c.companyName}</div>
                      <div className="text-xs text-neutral-400">
                        {c.contactName || c.recommendedContactRole || 'Contact TBD'}
                      </div>
                    </div>
                    <span className="rounded border border-rose-800 bg-rose-950/70 px-2 py-0.5 text-xs font-medium text-rose-300">
                      {c.daysOverdue}d overdue
                    </span>
                  </div>
                ))}
                {data?.dueTodayList.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-2.5 hover:bg-neutral-900"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{c.companyName}</div>
                      <div className="text-xs text-neutral-400">
                        {c.contactName || c.recommendedContactRole || 'Contact TBD'}
                      </div>
                    </div>
                    <span className="rounded border border-amber-800 bg-amber-950/70 px-2 py-0.5 text-xs font-medium text-amber-300">
                      Due today
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. Upcoming 7-Day Application Deadlines */}
          <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-rose-400" />
              <h2 className="text-sm font-semibold text-white">
                Application Deadlines (Next 7 Days: {data?.upcomingDeadlines.length ?? 0})
              </h2>
            </div>

            {!data || data.upcomingDeadlines.length === 0 ? (
              <div className="rounded border border-neutral-800 bg-black p-4 text-xs text-neutral-500">
                No application deadlines within the next 7 days.
              </div>
            ) : (
              <div className="divide-y divide-neutral-800">
                {data.upcomingDeadlines.map((d, idx) => (
                  <div
                    key={`${d.companyId}-${d.jobId || idx}`}
                    onClick={() => setSelectedId(d.companyId)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-2.5 hover:bg-neutral-900"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-white">
                          {d.companyName}
                        </span>
                        <CategoryBadge code={d.categoryCode} />
                      </div>
                      <div className="text-xs text-neutral-400">
                        {d.roleTitle} · <SafeExternalLink url={d.jobUrl} label="Link" />
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-2 py-0.5 text-xs font-medium ${
                        d.daysLeft <= 1
                          ? 'border-rose-800 bg-rose-950/70 text-rose-300'
                          : 'border-amber-800 bg-amber-950/70 text-amber-300'
                      }`}
                    >
                      {d.daysLeft === 0 ? 'Today' : `In ${d.daysLeft}d`} ({d.deadline})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Inline REVIEW_REQUIRED Quick Triage */}
          <section className="rounded-lg border border-amber-800/60 bg-neutral-950 p-4 space-y-3 lg:col-span-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-white">
                REVIEW_REQUIRED Quick Triage ({data?.reviewRequiredList.length ?? 0})
              </h2>
            </div>

            {!data || data.reviewRequiredList.length === 0 ? (
              <div className="rounded border border-neutral-800 bg-black p-4 text-xs text-neutral-500">
                All companies are cleanly classified.
              </div>
            ) : (
              <div className="space-y-2">
                {data.reviewRequiredList.map((c) => {
                  const edit = triageEdits[c.id] ?? {
                    country: c.country || '',
                    employeeBand: c.employeeBand || '',
                    categoryCode: c.categoryCode,
                  };
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col justify-between gap-3 rounded-md border border-neutral-800 bg-black p-3 text-xs lg:flex-row lg:items-center"
                    >
                      <div
                        onClick={() => setSelectedId(c.id)}
                        className="cursor-pointer space-y-0.5"
                      >
                        <div className="font-semibold text-white hover:underline">
                          {c.companyName}{' '}
                          <span className="font-mono text-[11px] text-neutral-500">
                            ({c.recordId})
                          </span>
                        </div>
                        <div className="text-amber-300/90">
                          {c.classificationReason || 'Missing or ambiguous Country / Employee_Band'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={edit.country}
                          onChange={(e) =>
                            setTriageEdits((prev) => ({
                              ...prev,
                              [c.id]: { ...edit, country: e.target.value },
                            }))
                          }
                          placeholder="Country"
                          className="w-32 rounded border border-neutral-800 bg-neutral-950 px-2 py-1 text-white"
                        />
                        <select
                          value={edit.employeeBand}
                          onChange={(e) =>
                            setTriageEdits((prev) => ({
                              ...prev,
                              [c.id]: { ...edit, employeeBand: e.target.value },
                            }))
                          }
                          className="rounded border border-neutral-800 bg-neutral-950 px-2 py-1 text-white"
                        >
                          <option value="">Employee Band</option>
                          {EMPLOYEE_BAND_OPTIONS.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                        <select
                          value={edit.categoryCode}
                          onChange={(e) =>
                            setTriageEdits((prev) => ({
                              ...prev,
                              [c.id]: { ...edit, categoryCode: e.target.value },
                            }))
                          }
                          className="rounded border border-neutral-800 bg-neutral-950 px-2 py-1 text-white"
                        >
                          {DROPDOWNS.Category_Code.map((code) => (
                            <option key={code} value={code}>{code}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={savingId === c.id}
                          onClick={() => saveTriage(c.id)}
                          className="inline-flex items-center gap-1 rounded bg-white text-black font-semibold px-2.5 py-1 font-medium hover:bg-neutral-200 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {savingId === c.id ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. High-Priority Ready to Contact */}
          <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4 space-y-3 lg:col-span-2">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-rose-400" />
              <h2 className="text-sm font-semibold text-white">
                High-Priority Prospects Ready / Not Contacted ({data?.highPriorityReadyList.length ?? 0})
              </h2>
            </div>

            {!data || data.highPriorityReadyList.length === 0 ? (
              <div className="rounded border border-neutral-800 bg-black p-4 text-xs text-neutral-500">
                No uncontacted High-priority companies right now.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {data.highPriorityReadyList.slice(0, 12).map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-neutral-800 bg-black p-3 hover:border-neutral-800"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-white">
                          {c.companyName}
                        </span>
                        <CategoryBadge code={c.categoryCode} />
                        <PriorityBadge priority={c.priority} />
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-400">
                        {c.internshipRoleTitle || 'Cold outreach'} ·{' '}
                        {c.contactName || c.recommendedContactRole || 'Contact TBD'}
                      </div>
                    </div>
                    <OutreachStatusBadge status={c.outreachStatus} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <CompanyDetailDrawer
        companyId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={loadFocus}
      />
    </div>
  );
}

