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
  Link2,
  Download,
} from 'lucide-react';
import type { CompanyRecord, LinkHealthEntry } from '@/types/crm';
import { CATEGORY_DEFINITIONS, DROPDOWNS } from '@/lib/constants';
import { getLocalDateString } from '@/lib/dates';
import {
  CategoryBadge,
  InternshipStatusBadge,
  SafeExternalLink,
} from '@/components/StatusBadge';
import { CompanyDetailDrawer } from '@/components/CompanyDetailDrawer';
import { AddCompanyModal } from '@/components/AddCompanyModal';

function LinkDot({ entry }: { entry?: LinkHealthEntry }) {
  if (!entry) return null;
  const color =
    entry.status === 'ok'
      ? 'bg-emerald-400'
      : entry.status === 'redirect'
      ? 'bg-sky-400'
      : entry.status === 'blocked'
      ? 'bg-amber-400'
      : 'bg-rose-500';
  return (
    <span
      className={`ml-1.5 inline-block h-2 w-2 rounded-full ${color}`}
      title={entry.message}
    />
  );
}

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

  // Bulk selection & inline edit state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkPriority, setBulkPriority] = useState('');
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkOutreach, setBulkOutreach] = useState('');
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);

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

  function toggleRowSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === companies.length && companies.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(companies.map((c) => c.id)));
    }
  }

  async function handleInlinePatch(
    companyId: string,
    updates: Record<string, unknown>
  ) {
    await fetch(`/api/companies/${companyId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...updates, _today: getLocalDateString() }),
    });
    await loadCompanies();
  }

  async function handleBulkApply() {
    if (selectedIds.size === 0) return;
    const updates: Record<string, string> = {};
    if (bulkPriority) updates.priority = bulkPriority;
    if (bulkCategory) updates.categoryCode = bulkCategory;
    if (bulkOutreach) updates.outreachStatus = bulkOutreach;
    if (Object.keys(updates).length === 0) return;

    setBulkBusy(true);
    setBulkMessage(null);
    try {
      const res = await fetch('/api/companies/bulk', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: Array.from(selectedIds),
          updates,
          _today: getLocalDateString(),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setBulkMessage(`Updated ${json.updatedCount} selected company record(s).`);
        setBulkPriority('');
        setBulkCategory('');
        setBulkOutreach('');
        await loadCompanies();
      }
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkCheckLinks() {
    if (selectedIds.size === 0) return;
    setBulkBusy(true);
    setBulkMessage(null);
    try {
      const res = await fetch('/api/companies/check-links-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedIds).slice(0, 20) }),
      });
      const json = await res.json();
      if (res.ok) {
        setBulkMessage(`Checked public URLs for ${json.checkedCount} company record(s).`);
        await loadCompanies();
      }
    } finally {
      setBulkBusy(false);
    }
  }

  const activeCatMeta = CATEGORY_DEFINITIONS.find((c) => c.code === category);
  const filterSelectClass =
    'rounded-md border border-neutral-800 bg-black px-2 py-1.5 text-xs text-white focus:border-neutral-500 focus:outline-none';
  const selectedParam = Array.from(selectedIds).join(',');

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">
            {activeCatMeta ? `${activeCatMeta.code} — ${activeCatMeta.name}` : 'Company Database'}
          </h1>
          <p className="text-xs text-neutral-400">
            {activeCatMeta
              ? `${activeCatMeta.geography} · Band: ${activeCatMeta.typicalEmployeeBand} · ${activeCatMeta.notes}`
              : 'Search, filter, sort, bulk-edit, or click any row to open details and Claude tailoring brief.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-900"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Company
          </button>
          <Link
            href="/import"
            className="inline-flex items-center gap-1.5 rounded-md bg-white text-black font-semibold px-3 py-1.5 text-xs font-medium hover:bg-neutral-200"
          >
            <Upload className="h-3.5 w-3.5" />
            Import .xlsx
          </Link>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-neutral-800 pb-3">
        <button
          type="button"
          onClick={() => selectCategory('ALL')}
          className={`rounded-md px-2.5 py-1 text-xs font-medium ${
            category === 'ALL'
              ? 'bg-white text-black font-semibold'
              : 'border border-neutral-800 bg-neutral-950 text-neutral-300 hover:bg-neutral-900'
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
                  ? 'bg-white text-black font-semibold'
                  : isReview
                  ? 'border border-amber-800/80 bg-amber-950/60 text-amber-300 hover:bg-amber-950'
                  : 'border border-neutral-800 bg-neutral-950 text-neutral-300 hover:bg-neutral-900'
              }`}
            >
              {isReview && <AlertTriangle className="h-3 w-3" />}
              {cat.code}
            </button>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
      <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, role, tech, notes..."
              className="w-full rounded-md border border-neutral-800 bg-black py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
            />
          </div>

          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className={filterSelectClass}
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
            className={filterSelectClass}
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
            className={filterSelectClass}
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
            className={filterSelectClass}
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
            className={filterSelectClass}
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
            className={filterSelectClass}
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
          <div className="mt-2 flex items-center justify-between text-xs text-neutral-400">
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
              className="font-medium text-neutral-300 hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Bulk Action Toolbar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white">
              {selectedIds.size} selected
            </span>
            <select
              value={bulkCategory}
              onChange={(e) => setBulkCategory(e.target.value)}
              className="rounded border border-neutral-800 bg-neutral-950 px-2 py-1 text-white"
            >
              <option value="">Set Category...</option>
              {DROPDOWNS.Category_Code.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={bulkPriority}
              onChange={(e) => setBulkPriority(e.target.value)}
              className="rounded border border-neutral-800 bg-neutral-950 px-2 py-1 text-white"
            >
              <option value="">Set Priority...</option>
              {DROPDOWNS.Priority.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <select
              value={bulkOutreach}
              onChange={(e) => setBulkOutreach(e.target.value)}
              className="rounded border border-neutral-800 bg-neutral-950 px-2 py-1 text-white"
            >
              <option value="">Set Outreach...</option>
              {DROPDOWNS.Outreach_Status.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={bulkBusy || (!bulkCategory && !bulkPriority && !bulkOutreach)}
              onClick={handleBulkApply}
              className="rounded bg-white text-black font-semibold px-3 py-1 font-medium hover:bg-neutral-200 disabled:opacity-50"
            >
              Apply
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkCheckLinks}
              className="inline-flex items-center gap-1 rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-neutral-200 hover:bg-neutral-800"
            >
              <Link2 className="h-3 w-3" />
              Check Links
            </button>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/api/export?format=xlsx&ids=${encodeURIComponent(selectedParam)}`}
              className="inline-flex items-center gap-1 rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-neutral-200 hover:bg-neutral-800"
            >
              <Download className="h-3 w-3" />
              Export .xlsx
            </a>
            <a
              href={`/api/export?format=csv&ids=${encodeURIComponent(selectedParam)}`}
              className="inline-flex items-center gap-1 rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-neutral-200 hover:bg-neutral-800"
            >
              <Download className="h-3 w-3" />
              Export .csv
            </a>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-neutral-400 hover:text-neutral-200"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {bulkMessage && (
        <div className="rounded-md border border-emerald-800 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-300">
          {bulkMessage}
        </div>
      )}

      {/* Data Table */}
      <div className="overflow-hidden rounded-lg border border-neutral-800 bg-neutral-950">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-800 bg-black text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={companies.length > 0 && selectedIds.size === companies.length}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible companies"
                  />
                </th>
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
                        className="inline-flex items-center gap-1 hover:text-white"
                      >
                        {col.label}
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {loading ? (
                <tr>
                  <td colSpan={13} className="px-4 py-12 text-center text-neutral-400">
                    Loading companies...
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-12 text-center text-neutral-500">
                    No companies match the current filter. Try importing an Excel batch or clearing filters.
                  </td>
                </tr>
              ) : (
                companies.map((c) => {
                  const fu = c.computedFollowUp;
                  let lh: Record<string, LinkHealthEntry> = {};
                  try {
                    lh = JSON.parse(c.linkHealthJson || '{}');
                  } catch {
                    lh = {};
                  }
                  const extraRoles = (c.jobOpenings?.length ?? 0) > 1 ? c.jobOpenings!.length : 0;

                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className="cursor-pointer transition-colors hover:bg-neutral-900"
                    >
                      <td
                        className="px-3 py-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(c.id)}
                          onChange={() => toggleRowSelect(c.id)}
                          aria-label={`Select ${c.companyName}`}
                        />
                      </td>
                      <td className="px-3 py-2.5 font-medium text-white">
                        <div className="max-w-[180px] truncate">{c.companyName}</div>
                        <div className="font-mono text-[10px] text-neutral-500">
                          {c.recordId}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <CategoryBadge code={c.categoryCode} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-neutral-300">
                        {c.country || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-neutral-300">
                        {c.employeeBand || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-neutral-400">
                        <div className="max-w-[140px] truncate">{c.industry || '—'}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <InternshipStatusBadge status={c.internshipStatus} />
                      </td>
                      <td className="px-3 py-2.5 text-neutral-300">
                        <div className="flex items-center gap-1.5 max-w-[180px]">
                          <span className="truncate">{c.internshipRoleTitle || '—'}</span>
                          {extraRoles > 1 && (
                            <span className="shrink-0 rounded border border-neutral-700 bg-neutral-900 px-1 py-0.5 text-[10px] text-neutral-200">
                              {extraRoles} roles
                            </span>
                          )}
                        </div>
                        {c.jobUrl && (
                          <div className="mt-0.5 flex items-center text-[11px]">
                            <SafeExternalLink url={c.jobUrl} label="Job posting" />
                            <LinkDot entry={lh.jobUrl} />
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span className="inline-flex items-center">
                          <SafeExternalLink url={c.websiteUrl} />
                          <LinkDot entry={lh.websiteUrl} />
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-neutral-300">
                        {c.contactName ? (
                          <div>
                            <div className="font-medium text-white">{c.contactName}</div>
                            <div className="text-[11px] text-neutral-400">
                              {c.contactTitle || c.recommendedContactRole || ''}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-neutral-400">
                            {c.recommendedContactRole
                              ? `Role: ${c.recommendedContactRole}`
                              : 'Not researched'}
                          </div>
                        )}
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={c.outreachStatus}
                          onChange={(e) =>
                            handleInlinePatch(c.id, { outreachStatus: e.target.value })
                          }
                          className="rounded border border-neutral-800 bg-black px-1.5 py-0.5 text-[11px] text-neutral-200 focus:border-neutral-500 focus:outline-none"
                        >
                          {DROPDOWNS.Outreach_Status.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={c.priority}
                          onChange={(e) =>
                            handleInlinePatch(c.id, { priority: e.target.value })
                          }
                          className="rounded border border-neutral-800 bg-black px-1.5 py-0.5 text-[11px] text-neutral-200 focus:border-neutral-500 focus:outline-none"
                        >
                          {DROPDOWNS.Priority.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        {fu?.moveOnSuggested ? (
                          <span className="rounded border border-amber-800/80 bg-amber-950/70 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                            Confirm move on
                          </span>
                        ) : fu?.isOverdue ? (
                          <span className="rounded border border-rose-800/80 bg-rose-950/70 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                            {fu.nextFollowUpDate} ({fu.daysOverdue}d late)
                          </span>
                        ) : fu?.isDueToday ? (
                          <span className="rounded border border-amber-800/80 bg-amber-950/70 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                            Today ({fu.nextFollowUpDate})
                          </span>
                        ) : (
                          <span className="text-neutral-400">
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
    <Suspense fallback={<div className="p-6 text-sm text-neutral-400">Loading...</div>}>
      <CompaniesContent />
    </Suspense>
  );
}
