'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Upload,
  Plus,
  AlertTriangle,
  CalendarClock,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Send,
  MessageSquareReply,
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
import { AddCompanyModal } from '@/components/AddCompanyModal';

interface DashboardData {
  today: string;
  kpis: {
    totalCompanies: number;
    activeOpenings: number;
    coldOutreachProspects: number;
    notContactedOrReady: number;
    contacted: number;
    repliesReceived: number;
    followUpsDueToday: number;
    overdueFollowUps: number;
    noResponseMoveOn: number;
    reviewRequiredCount: number;
    moveOnSuggestedCount: number;
  };
  breakdowns: {
    byCategory: Array<{ code: string; name: string; shortName: string; count: number }>;
    byCountry: Array<{ label: string; count: number }>;
    byInternshipStatus: Array<{ label: string; count: number }>;
    byOutreachStatus: Array<{ label: string; count: number }>;
  };
  dueTodayList: Array<CompanyRecord & { daysOverdue: number }>;
  overdueList: Array<CompanyRecord & { daysOverdue: number }>;
  moveOnSuggestedList: Array<CompanyRecord & { moveOnEligibleDate: string | null }>;
  recentBatches: Array<{
    id: string;
    filename: string;
    importedCount: number;
    updatedCount: number;
    skippedCount: number;
    invalidCount: number;
    createdAt: string;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  async function loadDashboard() {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?today=${getLocalDateString()}`);
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const kpis = data?.kpis;

  const kpiCards = [
    {
      label: 'Total companies',
      value: kpis?.totalCompanies ?? 0,
      href: '/companies',
      icon: Building2,
      tone: 'text-white',
    },
    {
      label: 'Active internship openings',
      value: kpis?.activeOpenings ?? 0,
      href: '/companies?internshipStatus=Open',
      icon: CheckCircle2,
      tone: 'text-emerald-400',
    },
    {
      label: 'Cold outreach prospects',
      value: kpis?.coldOutreachProspects ?? 0,
      href: '/companies?internshipStatus=No+internship+opening+found',
      icon: Send,
      tone: 'text-sky-400',
    },
    {
      label: 'Not contacted / ready',
      value: kpis?.notContactedOrReady ?? 0,
      href: '/companies?outreachStatus=Ready+to+contact',
      icon: Clock,
      tone: 'text-neutral-200',
    },
    {
      label: 'Contacted',
      value: kpis?.contacted ?? 0,
      href: '/companies?outreachStatus=Email+sent',
      icon: Send,
      tone: 'text-neutral-300',
    },
    {
      label: 'Replies received',
      value: kpis?.repliesReceived ?? 0,
      href: '/companies?outreachStatus=Replied',
      icon: MessageSquareReply,
      tone: 'text-emerald-400',
    },
    {
      label: 'Follow-ups due today',
      value: kpis?.followUpsDueToday ?? 0,
      href: '/follow-ups?tab=due_today',
      icon: CalendarClock,
      tone: 'text-amber-400',
    },
    {
      label: 'Overdue follow-ups',
      value: kpis?.overdueFollowUps ?? 0,
      href: '/follow-ups?tab=overdue',
      icon: AlertTriangle,
      tone: (kpis?.overdueFollowUps ?? 0) > 0 ? 'text-rose-400' : 'text-neutral-200',
    },
    {
      label: 'No response — move on',
      value: kpis?.noResponseMoveOn ?? 0,
      href: '/companies?outreachStatus=Move+on',
      icon: ArrowRight,
      tone: 'text-neutral-400',
    },
  ];

  const maxCatCount = Math.max(
    1,
    ...(data?.breakdowns.byCategory.map((c) => c.count) ?? [1])
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">
            Internship Search Control Panel
          </h1>
          <p className="text-sm text-neutral-400">
            Track researched companies, categorisation, and manual follow-ups ({data?.today || getLocalDateString()}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm font-medium text-neutral-200 hover:bg-neutral-900"
          >
            <Plus className="h-4 w-4" />
            Add company
          </button>
          <Link
            href="/import"
            className="inline-flex items-center gap-1.5 rounded-md bg-white text-black font-semibold px-3.5 py-2 text-sm font-medium hover:bg-neutral-200"
          >
            <Upload className="h-4 w-4" />
            Import companies (.xlsx)
          </Link>
        </div>
      </div>

      {/* Actionable Alerts */}
      {((kpis?.reviewRequiredCount ?? 0) > 0 || (kpis?.moveOnSuggestedCount ?? 0) > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(kpis?.reviewRequiredCount ?? 0) > 0 && (
            <Link
              href="/companies?category=REVIEW_REQUIRED"
              className="flex items-center justify-between rounded-lg border border-amber-800/80 bg-amber-950/50 px-4 py-3 text-sm text-amber-200 hover:bg-amber-950/80"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <span>
                  <strong>{kpis?.reviewRequiredCount}</strong> company record(s) in{' '}
                  <code className="font-mono text-xs text-amber-300">REVIEW_REQUIRED</code> need classification review.
                </span>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          )}
          {(kpis?.moveOnSuggestedCount ?? 0) > 0 && (
            <Link
              href="/follow-ups?tab=move_on_suggested"
              className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-950 px-4 py-3 text-sm text-neutral-200 hover:bg-neutral-900"
            >
              <div className="flex items-center gap-2.5">
                <CalendarClock className="h-4 w-4 text-amber-400" />
                <span>
                  <strong>{kpis?.moveOnSuggestedCount}</strong> company record(s) hit FU2 + 7 days with no reply — ready for move-on confirmation.
                </span>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          )}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="rounded-lg border border-neutral-800 bg-neutral-950 p-4 transition-colors hover:border-neutral-800 hover:bg-neutral-900"
            >
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>{card.label}</span>
                <Icon className="h-3.5 w-3.5 text-neutral-500" />
              </div>
              <div className={`mt-2 text-2xl font-semibold ${card.tone}`}>
                {loading && !data ? '—' : card.value}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Due Today & Overdue Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Due Today ({data?.dueTodayList.length ?? 0})
            </h2>
            <Link
              href="/follow-ups?tab=due_today"
              className="text-xs font-medium text-neutral-300 hover:text-neutral-200 hover:underline"
            >
              Open Follow-Up Manager →
            </Link>
          </div>
          {!data || data.dueTodayList.length === 0 ? (
            <div className="rounded-md border border-neutral-800 bg-black p-6 text-center text-xs text-neutral-500">
              No follow-ups due today.
            </div>
          ) : (
            <div className="divide-y divide-neutral-800">
              {data.dueTodayList.slice(0, 8).map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded px-2 py-2.5 hover:bg-neutral-900"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-white">
                        {c.companyName}
                      </span>
                      <PriorityBadge priority={c.priority} />
                    </div>
                    <div className="text-xs text-neutral-400">
                      {c.contactName || c.recommendedContactRole || 'Contact not set'} ·{' '}
                      {c.followUpStatus}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-medium text-amber-400">
                      Due {c.nextFollowUpDate}
                    </div>
                    <OutreachStatusBadge status={c.outreachStatus} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Overdue Follow-ups ({data?.overdueList.length ?? 0})
            </h2>
            <Link
              href="/follow-ups?tab=overdue"
              className="text-xs font-medium text-neutral-300 hover:text-neutral-200 hover:underline"
            >
              View all overdue →
            </Link>
          </div>
          {!data || data.overdueList.length === 0 ? (
            <div className="rounded-md border border-neutral-800 bg-black p-6 text-center text-xs text-neutral-500">
              No overdue follow-ups.
            </div>
          ) : (
            <div className="divide-y divide-neutral-800">
              {data.overdueList.slice(0, 8).map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded px-2 py-2.5 hover:bg-neutral-900"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-white">
                        {c.companyName}
                      </span>
                      <CategoryBadge code={c.categoryCode} />
                    </div>
                    <div className="text-xs text-neutral-400">
                      Due {c.nextFollowUpDate} ·{' '}
                      <SafeExternalLink url={c.websiteUrl} />
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-rose-800/80 bg-rose-950/70 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                    {c.daysOverdue}d overdue
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Category & Status Breakdowns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Seven Categories */}
        <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-white">
            Companies by Category
          </h2>
          <div className="space-y-2.5">
            {data?.breakdowns.byCategory.map((cat) => {
              const pct = Math.round((cat.count / maxCatCount) * 100);
              return (
                <Link
                  key={cat.code}
                  href={`/companies?category=${cat.code}`}
                  className="block rounded p-1.5 hover:bg-neutral-900"
                >
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-200">
                      <span className="mr-2 font-mono text-[11px] text-neutral-400">
                        {cat.code}
                      </span>
                      {cat.name}
                    </span>
                    <span className="font-semibold text-white">{cat.count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-900">
                    <div
                      className={`h-full rounded-full ${
                        cat.code === 'REVIEW_REQUIRED'
                          ? 'bg-amber-500'
                          : 'bg-white'
                      }`}
                      style={{ width: `${cat.count > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Country, Internship, Outreach compact summaries */}
        <section className="space-y-4">
          <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
            <h2 className="mb-2.5 text-sm font-semibold text-white">By Country</h2>
            {!data || data.breakdowns.byCountry.length === 0 ? (
              <p className="text-xs text-neutral-500">No companies imported yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {data.breakdowns.byCountry.slice(0, 7).map((item) => (
                  <div key={item.label} className="flex justify-between">
                    <span className="text-neutral-400">{item.label}</span>
                    <span className="font-semibold text-white">{item.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
            <h2 className="mb-2.5 text-sm font-semibold text-white">
              Internship Status
            </h2>
            {!data || data.breakdowns.byInternshipStatus.length === 0 ? (
              <p className="text-xs text-neutral-500">No data yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {data.breakdowns.byInternshipStatus.map((item) => (
                  <div key={item.label} className="flex justify-between">
                    <span className="text-neutral-400">{item.label}</span>
                    <span className="font-semibold text-white">{item.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
            <h2 className="mb-2.5 text-sm font-semibold text-white">
              Outreach Status
            </h2>
            {!data || data.breakdowns.byOutreachStatus.length === 0 ? (
              <p className="text-xs text-neutral-500">No data yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {data.breakdowns.byOutreachStatus.map((item) => (
                  <div key={item.label} className="flex justify-between">
                    <span className="text-neutral-400">{item.label}</span>
                    <span className="font-semibold text-white">{item.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Recent Import Batches */}
      {data && data.recentBatches.length > 0 && (
        <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Recent Import Batches
            </h2>
            <Link href="/import" className="text-xs font-medium text-neutral-300 hover:underline">
              Open Importer →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-800 text-neutral-400">
                  <th className="py-2 pr-4 font-medium">File</th>
                  <th className="py-2 pr-4 font-medium">Imported</th>
                  <th className="py-2 pr-4 font-medium">Updated</th>
                  <th className="py-2 pr-4 font-medium">Skipped</th>
                  <th className="py-2 pr-4 font-medium">Invalid</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {data.recentBatches.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 pr-4 font-medium text-neutral-200">{b.filename}</td>
                    <td className="py-2 pr-4 text-emerald-400">{b.importedCount}</td>
                    <td className="py-2 pr-4 text-neutral-300">{b.updatedCount}</td>
                    <td className="py-2 pr-4 text-neutral-400">{b.skippedCount}</td>
                    <td className="py-2 pr-4 text-rose-400">{b.invalidCount}</td>
                    <td className="py-2 text-neutral-500">
                      {new Date(b.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <CompanyDetailDrawer
        companyId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={loadDashboard}
      />
      <AddCompanyModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={loadDashboard}
      />
    </div>
  );
}
