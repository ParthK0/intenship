'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  X,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Mail,
  MessageSquare,
  Plus,
  ShieldAlert,
  UserCheck,
  History,
  Maximize2,
} from 'lucide-react';
import type { CompanyRecord } from '@/types/crm';
import { DROPDOWNS } from '@/lib/constants';
import { getContactStrategyGuidance } from '@/lib/contactStrategy';
import { getLocalDateString } from '@/lib/dates';
import {
  CategoryBadge,
  InternshipStatusBadge,
  OutreachStatusBadge,
  PriorityBadge,
  SafeExternalLink,
} from './StatusBadge';

export function CompanyDetailDrawer({
  companyId,
  onClose,
  onUpdated,
  embedded = false,
}: {
  companyId: string | null;
  onClose?: () => void;
  onUpdated?: () => void;
  embedded?: boolean;
}) {
  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Editable form states
  const [categoryCode, setCategoryCode] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [internshipStatus, setInternshipStatus] = useState('Not checked');
  const [indiaEligibility, setIndiaEligibility] = useState('');
  const [outreachStatus, setOutreachStatus] = useState('Not contacted');
  const [outcome, setOutcome] = useState('Pending');
  const [firstContactDate, setFirstContactDate] = useState('');
  const [followUp1Due, setFollowUp1Due] = useState('');
  const [followUp2Due, setFollowUp2Due] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [contactLinkedInUrl, setContactLinkedInUrl] = useState('');
  const [publicEmail, setPublicEmail] = useState('');
  const [emailVerif, setEmailVerif] = useState('');
  const [ownerNotes, setOwnerNotes] = useState('');

  // New activity form
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [actDate, setActDate] = useState(getLocalDateString());
  const [actType, setActType] = useState('Initial email sent');
  const [actChannel, setActChannel] = useState('Email');
  const [actSubject, setActSubject] = useState('');
  const [actSummary, setActSummary] = useState('');
  const [actReplyStatus, setActReplyStatus] = useState('No reply yet');
  const [actNextAction, setActNextAction] = useState('');
  const [actNextDate, setActNextDate] = useState('');
  const [actOutcome, setActOutcome] = useState('Pending');
  const [actProofUrl, setActProofUrl] = useState('');
  const [actNotes, setActNotes] = useState('');

  async function loadCompany(id: string) {
    setLoading(true);
    setError(null);
    try {
      const today = getLocalDateString();
      const res = await fetch(`/api/companies/${id}?today=${today}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to load company');
      } else {
        const c: CompanyRecord = json.company;
        setCompany(c);
        syncForm(c);
      }
    } catch {
      setError('Network error loading company');
    } finally {
      setLoading(false);
    }
  }

  function syncForm(c: CompanyRecord) {
    setCategoryCode(c.categoryCode);
    setPriority(c.priority || 'Medium');
    setInternshipStatus(c.internshipStatus || 'Not checked');
    setIndiaEligibility(c.indiaApplicantEligibility || '');
    setOutreachStatus(c.outreachStatus || 'Not contacted');
    setOutcome(c.outcome || 'Pending');
    setFirstContactDate(c.firstContactDate || '');
    setFollowUp1Due(c.followUp1Due || '');
    setFollowUp2Due(c.followUp2Due || '');
    setContactName(c.contactName || '');
    setContactTitle(c.contactTitle || '');
    setContactLinkedInUrl(c.contactLinkedInUrl || '');
    setPublicEmail(c.publicProfessionalEmail || '');
    setEmailVerif(c.emailVerificationStatus || '');
    setOwnerNotes(c.ownerNotes || '');
  }

  useEffect(() => {
    if (companyId) {
      loadCompany(companyId);
    } else {
      setCompany(null);
    }
  }, [companyId]);

  if (!companyId) return null;

  async function patchCompany(payload: Record<string, unknown>, message?: string) {
    if (!company) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/companies/${company.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, _today: getLocalDateString() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Update failed');
      } else {
        setCompany(json.company);
        syncForm(json.company);
        setFeedback(message || 'Saved changes.');
        onUpdated?.();
      }
    } catch {
      setError('Network error saving update');
    } finally {
      setSaving(false);
    }
  }

  async function quickLogActivity(payload: Record<string, unknown>, message: string) {
    if (!company) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/companies/${company.id}/activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, _today: getLocalDateString() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to log activity');
      } else {
        setCompany(json.company);
        syncForm(json.company);
        setFeedback(message);
        setShowActivityForm(false);
        onUpdated?.();
      }
    } catch {
      setError('Network error logging activity');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    await quickLogActivity(
      {
        activityDate: actDate,
        activityType: actType,
        channel: actChannel,
        subjectOrMessageRef: actSubject || null,
        activitySummary: actSummary || null,
        replyStatus: actReplyStatus,
        nextAction: actNextAction || null,
        nextFollowUpDate: actNextDate || null,
        outcome: actOutcome,
        proofOrThreadUrl: actProofUrl || null,
        notes: actNotes || null,
      },
      'Activity logged and follow-up schedule updated.'
    );
    setActSubject('');
    setActSummary('');
    setActNextAction('');
    setActNextDate('');
    setActProofUrl('');
    setActNotes('');
  }

  const guidance = company
    ? getContactStrategyGuidance({
        employeeBand: company.employeeBand,
        categoryCode: company.categoryCode,
        publicProfessionalEmail: company.publicProfessionalEmail,
        emailVerificationStatus: company.emailVerificationStatus,
      })
    : null;

  const isInternational =
    company?.country && company.country.trim().toLowerCase() !== 'india';

  const content = (
    <div className="flex h-full flex-col bg-white">
      {/* Top Bar */}
      <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
        <div className="min-w-0 pr-3">
          {company ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">
                  {company.companyName}
                </h2>
                <CategoryBadge code={company.categoryCode} />
                <PriorityBadge priority={company.priority} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="font-mono">{company.recordId}</span>
                <span>{company.country || 'Country unknown'}{company.cityOrRegion ? ` · ${company.cityOrRegion}` : ''}</span>
                <span>{company.industry || 'Industry unknown'}</span>
                <span>
                  Band: {company.employeeBand || 'Unknown'}
                  {company.employeeCountEstimate ? ` (est. ${company.employeeCountEstimate})` : ''}
                </span>
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-500">Loading company...</div>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {!embedded && company && (
            <Link
              href={`/companies/${company.id}`}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Open full page view"
            >
              <Maximize2 className="h-4 w-4" />
            </Link>
          )}
          {!embedded && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close detail"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {loading && !company && (
          <div className="py-12 text-center text-sm text-slate-500">
            Loading company details...
          </div>
        )}
        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        {feedback && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            {feedback}
          </div>
        )}

        {company && (
          <>
            {/* Classification warning if REVIEW_REQUIRED */}
            {company.categoryCode === 'REVIEW_REQUIRED' && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Categorisation Review Required
                </div>
                <p className="mt-1 text-amber-800">
                  {company.classificationReason ||
                    'Incomplete or conflicting country / employee band data. Select a Category Code below once verified.'}
                </p>
              </div>
            )}

            {/* Move On Confirmation Suggestion */}
            {company.computedFollowUp?.moveOnSuggested && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">
                      Suggested: No response — move on
                    </div>
                    <p className="mt-0.5 text-amber-800">
                      Follow-up 2 was sent and 7+ calendar days have passed without a reply
                      (eligible since {company.computedFollowUp.moveOnEligibleDate}). Confirm before archiving from active follow-ups.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      patchCompany(
                        {
                          outreachStatus: 'Move on',
                          outcome: 'No response - move on',
                          followUpStatus: 'No response - move on',
                        },
                        'Confirmed: Marked as No response - move on.'
                      )
                    }
                    className="rounded-md bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
                  >
                    Confirm Move On
                  </button>
                </div>
              </div>
            )}

            {/* International eligibility alert */}
            {isInternational && (
              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span className="font-medium text-slate-700">
                  India Applicant Eligibility (International company):
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-medium ${
                    company.indiaApplicantEligibility === 'Eligible'
                      ? 'bg-emerald-100 text-emerald-800'
                      : company.indiaApplicantEligibility === 'Not eligible'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {company.indiaApplicantEligibility || 'Unclear'}
                </span>
              </div>
            )}

            {/* Key Links & Verification Dates */}
            <section className="rounded-lg border border-slate-200 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Links & Internship Opening
                </h3>
                <InternshipStatusBadge status={company.internshipStatus} />
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-500">Official Website:</span>{' '}
                  <SafeExternalLink url={company.websiteUrl} />
                </div>
                <div>
                  <span className="text-slate-500">Careers Page:</span>{' '}
                  <SafeExternalLink url={company.careersUrl} />
                </div>
                <div>
                  <span className="text-slate-500">Company LinkedIn:</span>{' '}
                  <SafeExternalLink url={company.companyLinkedInUrl} />
                </div>
                <div>
                  <span className="text-slate-500">Job URL:</span>{' '}
                  <SafeExternalLink url={company.jobUrl} />
                </div>
                <div>
                  <span className="text-slate-500">Role Title:</span>{' '}
                  <span className="font-medium text-slate-800">
                    {company.internshipRoleTitle || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Work Mode / Location:</span>{' '}
                  <span className="text-slate-800">
                    {company.workMode || 'Unknown'}
                    {company.jobLocation ? ` (${company.jobLocation})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Opening Verified Date:</span>{' '}
                  <span className="text-slate-800">
                    {company.openingLastVerifiedDate || 'Not verified'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Application Deadline:</span>{' '}
                  <span className="text-slate-800">
                    {company.applicationDeadline || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Headcount Source:</span>{' '}
                  <SafeExternalLink url={company.headcountSourceUrl} />
                </div>
                <div>
                  <span className="text-slate-500">Opening Source:</span>{' '}
                  <SafeExternalLink url={company.openingSourceUrl} />
                </div>
                <div>
                  <span className="text-slate-500">Research Source 1:</span>{' '}
                  <SafeExternalLink url={company.researchSourceUrl1} />
                </div>
                <div>
                  <span className="text-slate-500">Research Source 2:</span>{' '}
                  <SafeExternalLink url={company.researchSourceUrl2} />
                </div>
              </div>

              {(company.productOrServiceDesc ||
                company.relevantTeamsOrRoles ||
                company.techStackOrTools ||
                company.whyCompanyFitsProfile) && (
                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-700">
                  {company.productOrServiceDesc && (
                    <p>
                      <span className="font-medium text-slate-500">Product: </span>
                      {company.productOrServiceDesc}
                    </p>
                  )}
                  {company.relevantTeamsOrRoles && (
                    <p>
                      <span className="font-medium text-slate-500">Teams / Roles: </span>
                      {company.relevantTeamsOrRoles}
                    </p>
                  )}
                  {company.techStackOrTools && (
                    <p>
                      <span className="font-medium text-slate-500">Tech Stack: </span>
                      {company.techStackOrTools}
                    </p>
                  )}
                  {company.whyCompanyFitsProfile && (
                    <p>
                      <span className="font-medium text-slate-500">Fit Rationale: </span>
                      {company.whyCompanyFitsProfile}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Follow-up Workflow Controls */}
            <section className="rounded-lg border border-slate-200 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-slate-500" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Follow-Up Workflow
                  </h3>
                </div>
                <OutreachStatusBadge status={company.outreachStatus} />
              </div>

              <div className="mb-3 grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-3 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-slate-500">First Contact</div>
                  <div className="font-medium text-slate-900">
                    {company.firstContactDate || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Follow-up 1 (+7d)</div>
                  <div className="font-medium text-slate-900">
                    {company.followUp1Due || '—'}{' '}
                    <span className="text-[11px] text-slate-500">
                      ({company.followUp1Status})
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Follow-up 2 (+14d)</div>
                  <div className="font-medium text-slate-900">
                    {company.followUp2Due || '—'}{' '}
                    <span className="text-[11px] text-slate-500">
                      ({company.followUp2Status})
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Follow-up State</div>
                  <div className="font-semibold text-slate-900">
                    {company.computedFollowUp?.followUpStatus || company.followUpStatus}
                  </div>
                </div>
              </div>

              {/* One-click manual logging actions */}
              <div className="mb-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    quickLogActivity(
                      {
                        activityDate: getLocalDateString(),
                        activityType: 'Initial email sent',
                        channel: 'Email',
                        activitySummary: 'Marked initial outreach email sent manually.',
                        replyStatus: 'No reply yet',
                      },
                      'Initial email logged; Follow-up 1 (+7d) and Follow-up 2 (+14d) scheduled.'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Log Email Sent
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    quickLogActivity(
                      {
                        activityDate: getLocalDateString(),
                        activityType: 'LinkedIn message sent',
                        channel: 'LinkedIn',
                        activitySummary: 'Marked LinkedIn outreach message sent manually.',
                        replyStatus: 'No reply yet',
                      },
                      'LinkedIn outreach logged; Follow-up 1 (+7d) and Follow-up 2 (+14d) scheduled.'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Log LinkedIn Sent
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    quickLogActivity(
                      {
                        activityDate: getLocalDateString(),
                        activityType: 'Follow-up 1 sent',
                        channel: 'Email',
                        activitySummary: 'Logged Follow-up 1 sent manually.',
                        replyStatus: 'No reply yet',
                      },
                      'Follow-up 1 marked sent. Follow-up 2 remains scheduled.'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Log Follow-up 1 Sent
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    quickLogActivity(
                      {
                        activityDate: getLocalDateString(),
                        activityType: 'Follow-up 2 sent',
                        channel: 'Email',
                        activitySummary: 'Logged Follow-up 2 sent manually.',
                        replyStatus: 'No reply yet',
                      },
                      'Follow-up 2 marked sent.'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Log Follow-up 2 Sent
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    quickLogActivity(
                      {
                        activityDate: getLocalDateString(),
                        activityType: 'Reply received',
                        channel: 'Email',
                        activitySummary: 'Reply received — pending reminders stopped.',
                        replyStatus: 'Positive reply',
                        outcome: 'Pending',
                      },
                      'Reply logged. Pending follow-up reminders stopped.'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Log Reply (Stop Reminders)
                </button>
              </div>

              {/* Editable CRM & Follow-up Fields */}
              <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Category Code
                  </label>
                  <select
                    value={categoryCode}
                    onChange={(e) => setCategoryCode(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    {DROPDOWNS.Category_Code.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Internship Status
                  </label>
                  <select
                    value={internshipStatus}
                    onChange={(e) => setInternshipStatus(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    {DROPDOWNS.Internship_Status.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    {DROPDOWNS.Priority.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Outreach Status
                  </label>
                  <select
                    value={outreachStatus}
                    onChange={(e) => setOutreachStatus(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    {DROPDOWNS.Outreach_Status.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Outcome
                  </label>
                  <select
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    {DROPDOWNS.Outcome.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    India Eligibility
                  </label>
                  <select
                    value={indiaEligibility}
                    onChange={(e) => setIndiaEligibility(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="">—</option>
                    {DROPDOWNS.India_Applicant_Eligibility.map((el) => (
                      <option key={el} value={el}>
                        {el}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    First Contact Date
                  </label>
                  <input
                    type="date"
                    value={firstContactDate}
                    onChange={(e) => setFirstContactDate(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Follow-up 1 Due
                  </label>
                  <input
                    type="date"
                    value={followUp1Due}
                    onChange={(e) => setFollowUp1Due(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Follow-up 2 Due
                  </label>
                  <input
                    type="date"
                    value={followUp2Due}
                    onChange={(e) => setFollowUp2Due(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
              </div>
            </section>

            {/* Contact Strategy Helper & Verified Contact Fields */}
            <section className="rounded-lg border border-slate-200 p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Contact Strategy Helper (Guidance Only)
              </h3>
              {guidance && (
                <div className="mb-3 rounded-md bg-slate-50 p-3 text-xs text-slate-700">
                  <div className="font-medium text-slate-900">
                    {guidance.matchedBandLabel}: {guidance.primaryRoles}
                  </div>
                  <div className="mt-1 text-slate-600">
                    Secondary route: {guidance.secondaryRoute}
                  </div>
                  <div className="mt-1 flex items-start gap-1.5 text-[11px] text-slate-600">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span>{guidance.emailSafetyNote}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Contact Name
                  </label>
                  <input
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Verified public contact name"
                    className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Contact Title / Role
                  </label>
                  <input
                    value={contactTitle}
                    onChange={(e) => setContactTitle(e.target.value)}
                    placeholder={company.recommendedContactRole || 'e.g. Engineering Manager'}
                    className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Contact LinkedIn URL
                  </label>
                  <input
                    value={contactLinkedInUrl}
                    onChange={(e) => setContactLinkedInUrl(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Public Professional Email
                  </label>
                  <input
                    value={publicEmail}
                    onChange={(e) => setPublicEmail(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Email Verification Status
                  </label>
                  <select
                    value={emailVerif}
                    onChange={(e) => setEmailVerif(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="">—</option>
                    {DROPDOWNS.Email_Verification_Status.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  {company.contactLinkedInUrl && (
                    <SafeExternalLink
                      url={company.contactLinkedInUrl}
                      label="Open Contact LinkedIn"
                      className="text-xs font-medium"
                    />
                  )}
                </div>
              </div>

              <div className="mt-3">
                <label className="block text-[11px] font-medium text-slate-600">
                  Owner Notes
                </label>
                <textarea
                  rows={2}
                  value={ownerNotes}
                  onChange={(e) => setOwnerNotes(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              {company.researchNotes && (
                <div className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-600">
                  <span className="font-medium text-slate-700">Research Notes: </span>
                  {company.researchNotes}
                </div>
              )}

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    patchCompany({
                      categoryCode,
                      priority,
                      internshipStatus,
                      indiaApplicantEligibility: indiaEligibility || null,
                      outreachStatus,
                      outcome,
                      firstContactDate: firstContactDate || null,
                      followUp1Due: followUp1Due || null,
                      followUp2Due: followUp2Due || null,
                      contactName: contactName || null,
                      contactTitle: contactTitle || null,
                      contactLinkedInUrl: contactLinkedInUrl || null,
                      publicProfessionalEmail: publicEmail || null,
                      emailVerificationStatus: emailVerif || null,
                      ownerNotes: ownerNotes || null,
                    })
                  }
                  className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Company Changes'}
                </button>
              </div>
            </section>

            {/* Activity History & Manual Activity Logger */}
            <section className="rounded-lg border border-slate-200 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Follow-Up Activity Log ({company.activities?.length ?? 0})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowActivityForm(!showActivityForm)}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Activity
                </button>
              </div>

              {showActivityForm && (
                <form
                  onSubmit={handleAddActivity}
                  className="mb-4 space-y-2.5 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div>
                      <label className="block font-medium text-slate-600">Date</label>
                      <input
                        type="date"
                        required
                        value={actDate}
                        onChange={(e) => setActDate(e.target.value)}
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600">
                        Activity Type
                      </label>
                      <select
                        value={actType}
                        onChange={(e) => setActType(e.target.value)}
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                      >
                        {DROPDOWNS.Activity_Type.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600">Channel</label>
                      <select
                        value={actChannel}
                        onChange={(e) => setActChannel(e.target.value)}
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                      >
                        {DROPDOWNS.Channel.map((ch) => (
                          <option key={ch} value={ch}>
                            {ch}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600">
                        Reply Status
                      </label>
                      <select
                        value={actReplyStatus}
                        onChange={(e) => setActReplyStatus(e.target.value)}
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                      >
                        {DROPDOWNS.Reply_Status.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600">Outcome</label>
                      <select
                        value={actOutcome}
                        onChange={(e) => setActOutcome(e.target.value)}
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                      >
                        {DROPDOWNS.Outcome.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-600">
                        Override Next Follow-Up Date
                      </label>
                      <input
                        type="date"
                        value={actNextDate}
                        onChange={(e) => setActNextDate(e.target.value)}
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      value={actSubject}
                      onChange={(e) => setActSubject(e.target.value)}
                      placeholder="Subject / Message Reference"
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    />
                    <input
                      value={actProofUrl}
                      onChange={(e) => setActProofUrl(e.target.value)}
                      placeholder="Proof / Thread URL (https://...)"
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    />
                  </div>
                  <input
                    value={actSummary}
                    onChange={(e) => setActSummary(e.target.value)}
                    placeholder="Short summary of outreach or reply..."
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      value={actNextAction}
                      onChange={(e) => setActNextAction(e.target.value)}
                      placeholder="Next action"
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    />
                    <input
                      value={actNotes}
                      onChange={(e) => setActNotes(e.target.value)}
                      placeholder="Notes"
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowActivityForm(false)}
                      className="rounded border border-slate-200 bg-white px-2.5 py-1 text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded bg-slate-900 px-3 py-1 font-medium text-white hover:bg-slate-800"
                    >
                      Save Activity
                    </button>
                  </div>
                </form>
              )}

              {(!company.activities || company.activities.length === 0) ? (
                <p className="text-xs text-slate-500">
                  No outreach activities logged yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {company.activities.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-md border border-slate-200 bg-slate-50/50 p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {a.activityType}
                          {a.channel ? ` · ${a.channel}` : ''}
                        </span>
                        <span className="text-slate-500">{a.activityDate || 'No date'}</span>
                      </div>
                      {a.subjectOrMessageRef && (
                        <div className="mt-1 font-medium text-slate-700">
                          Ref: {a.subjectOrMessageRef}
                        </div>
                      )}
                      {a.activitySummary && (
                        <div className="mt-0.5 text-slate-600">{a.activitySummary}</div>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        {a.replyStatus && <span>Reply: {a.replyStatus}</span>}
                        {a.outcome && <span>Outcome: {a.outcome}</span>}
                        {a.proofOrThreadUrl && (
                          <SafeExternalLink url={a.proofOrThreadUrl} label="Thread link" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Change History */}
            {company.changeLogs && company.changeLogs.length > 0 && (
              <section className="rounded-lg border border-slate-200 p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <History className="h-3.5 w-3.5" />
                  Audit Change History
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto text-[11px] text-slate-600">
                  {company.changeLogs.map((log) => (
                    <div key={log.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1">
                      <div>
                        <span className="font-mono font-medium text-slate-800">{log.field}</span>:{' '}
                        <span className="text-slate-400">{log.oldValue || '∅'}</span> →{' '}
                        <span className="text-slate-800">{log.newValue || '∅'}</span>
                      </div>
                      <span className="shrink-0 text-slate-400">{log.source}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
      <div className="flex-1" onClick={onClose} />
      <div className="h-full w-full max-w-3xl shadow-2xl">{content}</div>
    </div>
  );
}

