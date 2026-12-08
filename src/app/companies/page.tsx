'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  Plus,
  Upload,
  ArrowUpDown,
  Filter,
  AlertTriangle,
} from 'lucide-react';
import type { CompanyRecord } from '@/types/crm';
import { CATEGORY_DEFINITIONS, DROPDOWNS } from '@/lib/constants';
import { getLocalDateString } from '@/lib/dates';
import {
  CategoryBadge,
  InternshipStatusBadge,
  OutreachStatusBadge,
  PriorityBadge,
  SafeExternalLink,
} from '@/components/StatusBadge';
import { CompanyDetailDrawer } from '@/components/CompanyDetailDrawer';
import { AddCompanyModal } from '@/components/AddCompanyModal';

function CompaniesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [category, setCategory] = useState(searchParams.get('category') || 'ALL');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [country, setCountry] = useState(searchParams.get('country') || '');
  const [employeeBand, setEmployeeBand] = useState(searchParams.get('employeeBand') || '');
  const [industry, setIndustry] = useState(searchParams.get('industry') || '');
  const [internshipStatus, setInternshipStatus] = useState(
    searchParams.get('internshipStatus') || ''
  );
  const [priority, setPriority] = useState(searchParams.get('priority') || '');
  const [outreachStatus, setOutreachStatus] = useState(
    searchParams.get('outreachStatus') || ''
  );
  const [followUpQueue, setFollowUpQueue] = useState(
    searchParams.get('followUpQueue') || ''
  );
  const [sortBy, setSortBy] = useState('nextFollowUpDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [facets, setFacets] = useState<{
    countries: string[];
    employeeBands: string[];
    industries: string[];
  }>({ countries: [], employeeBands: [], industries: [] });
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  // Sync URL query params into state when sidebar category link changes
  useEffect(() => {
    setCategory(searchParams.get('category') || 'ALL');
    setInternshipStatus(searchParams.get('internshipStatus') || '');
    setOutreachStatus(searchParams.get('outreachStatus') || '');
  }, [searchParams]);

  async function loadCompanies() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category && category !== 'ALL') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());
      if (country) params.set('country', country);
      if (employeeBand) params.set('employeeBand', employeeBand);
      if (industry) params.set('industry', industry);
      if (internshipStatus) params.set('internshipStatus', internshipStatus);
      if (priority) params.set('priority', priority);
      if (outreachStatus) params.set('outreachStatus', outreachStatus);
      if (followUpQueue) params.set('followUpQueue', followUpQueue);
      params.set('sortBy', sortBy);
      params.set('sortDir', sortDir);
      params.set('today', getLocalDateString());

      const res = await fetch(`/api/companies?${params.toString()}`);
      const json = await res.json();
      setCompanies(json.companies || []);
      setFacets(json.facets || { countries: [], employeeBands: [], industries: [] });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCompanies();
  }, [
    category,
    search,
    country,
    employeeBand,
    industry,
    internshipStatus,
    priority,
    outreachStatus,
    followUpQueue,
    sortBy,
    sortDir,
  ]);

  function toggleSort(col: string) {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  }

  function selectCategory(code: string) {
    setCategory(code);
    const url = code === 'ALL' ? '/companies' : `/companies?category=${code}`;
    router.replace(url);
  }

  const activeCatMeta = CATEGORY_DEFINITIONS.find((c) => c.code === category);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {activeCatMeta ? `${activeCatMeta.code} — ${activeCatMeta.name}` : 'Company Database'}
          </h1>
          <p className="text-xs text-slate-500">
            {activeCatMeta
              ? `${activeCatMeta.geography} · Band: ${activeCatMeta.typicalEmployeeBand} · ${activeCatMeta.notes}`
              : 'Search, filter, sort, and click any company row to inspect details and log outreach.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Company
          </button>
          <Link
            href="/import"
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" />
            Import .xlsx
          </Link>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => selectCategory('ALL')}
          className={`rounded-md px-2.5 py-1 text-xs font-medium ${
            category === 'ALL'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          All Categories
        </button>
        {CATEGORY_DEFINITIONS.map((cat) => {
          const isReview = cat.code === 'REVIEW_REQUIRED';
          const active = category === cat.code;
          return (
            <button
              key={cat.code}
              type="button"
              onClick={() => selectCategory(cat.code)}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                active
                  ? 'bg-slate-900 text-white'
                  : isReview
                  ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {isReview && <AlertTriangle className="h-3 w-3" />}
              {cat.code}
            </button>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, role, tech, notes..."
              className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-slate-900 focus:outline-none"
            />
          </div>

          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">All Countries</option>
            {facets.countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={employeeBand}
            onChange={(e) => setEmployeeBand(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">All Bands</option>
            {facets.employeeBands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={internshipStatus}
            onChange={(e) => setInternshipStatus(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">All Internship Statuses</option>
            {DROPDOWNS.Internship_Status.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={outreachStatus}
            onChange={(e) => setOutreachStatus(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">All Outreach Statuses</option>
            {DROPDOWNS.Outreach_Status.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">All Priorities</option>
            {DROPDOWNS.Priority.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={followUpQueue}
            onChange={(e) => setFollowUpQueue(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">All Follow-up States</option>
            <option value="due_today">Due Today</option>
            <option value="overdue">Overdue</option>
            <option value="upcoming">Upcoming</option>
            <option value="move_on_suggested">Move On Suggested</option>
            <option value="stopped">Stopped / Closed</option>
          </select>
        </div>

        {(search || country || employeeBand || industry || internshipStatus || priority || outreachStatus || followUpQueue) && (
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Filter className="h-3 w-3" />
              Showing {companies.length} filtered record(s)
            </span>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCountry('');
                setEmployeeBand('');
                setIndustry('');
                setInternshipStatus('');
                setPriority('');
                setOutreachStatus('');
                setFollowUpQueue('');
              }}
              className="font-medium text-indigo-600 hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                {[
                  { key: 'companyName', label: 'Company' },
                  { key: 'categoryCode', label: 'Category' },
                  { key: 'country', label: 'Country' },
                  { key: 'employeeBand', label: 'Band' },
                  { key: 'industry', label: 'Industry' },
                  { key: 'internshipStatus', label: 'Internship' },
                  { key: 'internshipRoleTitle', label: 'Role Title', noSort: true },
                  { key: 'websiteUrl', label: 'Website', noSort: true },
                  { key: 'contactName', label: 'Contact / Guidance', noSort: true },
                  { key: 'outreachStatus', label: 'Outreach' },
                  { key: 'priority', label: 'Priority' },
                  { key: 'nextFollowUpDate', label: 'Next Follow-up' },
                ].map((col) => (
                  <th key={col.key} className="whitespace-nowrap px-3 py-2.5">
                    {col.noSort ? (
                      col.label
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        {col.label}
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={12} className="px-4 py-12 text-center text-slate-500">
                    Loading companies...
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-12 text-center text-slate-500">
                    No companies match the current filter. Try importing an Excel batch or clearing filters.
                  </td>
                </tr>
              ) : (
                companies.map((c) => {
                  const fu = c.computedFollowUp;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        <div className="max-w-[180px] truncate">{c.companyName}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {c.recordId}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <CategoryBadge code={c.categoryCode} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                        {c.country || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                        {c.employeeBand || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <div className="max-w-[140px] truncate">{c.industry || '—'}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <InternshipStatusBadge status={c.internshipStatus} />
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        <div className="max-w-[160px] truncate">
                          {c.internshipRoleTitle || '—'}
                        </div>
                        {c.jobUrl && (
                          <div className="mt-0.5 text-[11px]">
                            <SafeExternalLink url={c.jobUrl} label="Job posting" />
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <SafeExternalLink url={c.websiteUrl} />
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {c.contactName ? (
                          <div>
                            <div className="font-medium text-slate-900">{c.contactName}</div>
                            <div className="text-[11px] text-slate-500">
                              {c.contactTitle || c.recommendedContactRole || ''}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-500">
                            {c.recommendedContactRole
                              ? `Role: ${c.recommendedContactRole}`
                              : 'Not researched'}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <OutreachStatusBadge status={c.outreachStatus} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <PriorityBadge priority={c.priority} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        {fu?.moveOnSuggested ? (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            Confirm move on
                          </span>
                        ) : fu?.isOverdue ? (
                          <span className="rounded bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                            {fu.nextFollowUpDate} ({fu.daysOverdue}d late)
                          </span>
                        ) : fu?.isDueToday ? (
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                            Today ({fu.nextFollowUpDate})
                          </span>
                        ) : (
                          <span className="text-slate-600">
                            {fu?.nextFollowUpDate || fu?.followUpStatus || '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CompanyDetailDrawer
        companyId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={loadCompanies}
      />
      <AddCompanyModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={loadCompanies}
      />
    </div>
  );
}

export default function CompaniesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading...</div>}>
      <CompaniesContent />
    </Suspense>
  );
}

