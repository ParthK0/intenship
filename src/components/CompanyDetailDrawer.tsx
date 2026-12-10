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
  Copy,
  Check,
  Link2,
  Briefcase,
  Trash2,
  Star,
} from 'lucide-react';
import type { CompanyRecord, JobOpeningRecord, LinkHealthEntry } from '@/types/crm';
import { DROPDOWNS, JOB_APPLICATION_STATUSES } from '@/lib/constants';
import { getContactStrategyGuidance } from '@/lib/contactStrategy';
import { buildClaudeContextBrief } from '@/lib/claudeBrief';
import { buildMasterProspectingPrompt } from '@/lib/masterPrompt';
import { getLocalDateString } from '@/lib/dates';
import {
  CategoryBadge,
  InternshipStatusBadge,
  OutreachStatusBadge,
  PriorityBadge,
  SafeExternalLink,
} from './StatusBadge';

function LinkHealthBadge({ entry }: { entry?: LinkHealthEntry }) {
  if (!entry) return null;
  const styles: Record<LinkHealthEntry['status'], string> = {
    ok: 'border-emerald-800/80 bg-emerald-950/70 text-emerald-300',
    redirect: 'border-sky-800/80 bg-sky-950/70 text-sky-300',
    dead: 'border-rose-800/80 bg-rose-950/70 text-rose-300',
    blocked: 'border-amber-800/80 bg-amber-950/70 text-amber-300',
    unreachable: 'border-rose-800/80 bg-rose-950/70 text-rose-300',
  };
  return (
    <span
      className={`ml-1.5 inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${styles[entry.status]}`}
      title={`Checked ${new Date(entry.checkedAt).toLocaleString()}: ${entry.message}`}
    >
      {entry.message}
    </span>
  );
}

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
  const [checkingLinks, setCheckingLinks] = useState(false);
  const [copiedClaude, setCopiedClaude] = useState(false);
  const [copiedDeepPrompt, setCopiedDeepPrompt] = useState(false);
  const [selectedBriefJobId, setSelectedBriefJobId] = useState<string>('');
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
  const [resumeVersion, setResumeVersion] = useState('');
  const [pitchAngle, setPitchAngle] = useState('');
  const [ownerNotes, setOwnerNotes] = useState('');

  // New JobOpening form
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobRoleTitle, setJobRoleTitle] = useState('');
  const [jobUrlInput, setJobUrlInput] = useState('');
  const [jobWorkMode, setJobWorkMode] = useState('Unknown');
  const [jobDeadline, setJobDeadline] = useState('');
  const [jobAppStatus, setJobAppStatus] = useState('Not applied');
  const [jobIsPrimary, setJobIsPrimary] = useState(false);
  const [jobNotes, setJobNotes] = useState('');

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
  const [actResumeVer, setActResumeVer] = useState('');
  const [actPitchAngle, setActPitchAngle] = useState('');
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
    setResumeVersion(c.resumeVersion || '');
    setPitchAngle(c.pitchAngle || '');
    setOwnerNotes(c.ownerNotes || '');
    setActResumeVer(c.resumeVersion || '');
    setActPitchAngle(c.pitchAngle || '');
    if (c.jobOpenings && c.jobOpenings.length > 0 && !selectedBriefJobId) {
      const prim = c.jobOpenings.find((j) => j.isPrimary) ?? c.jobOpenings[0];
      setSelectedBriefJobId(prim.id);
    }
  }

  useEffect(() => {
    if (companyId) {
      setSelectedBriefJobId('');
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
        resumeVersion: actResumeVer || null,
        pitchAngle: actPitchAngle || null,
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

  async function handleCopyClaudeBrief() {
    if (!company) return;
    const selectedJob =
      company.jobOpenings?.find((j) => j.id === selectedBriefJobId) ?? null;
    const brief = buildClaudeContextBrief(company, selectedJob);
    await navigator.clipboard.writeText(brief);
    setCopiedClaude(true);
    setFeedback('Copied structured Claude tailoring brief to clipboard.');
    setTimeout(() => setCopiedClaude(false), 2500);
  }

  async function handleCopyDeepResearchPrompt() {
    if (!company) return;
    const companySpec = `${company.companyName} | Website: ${company.websiteUrl || 'TBD'} | Category: ${company.categoryCode} | Country: ${company.country || 'TBD'}${company.internshipRoleTitle ? ` | Role: ${company.internshipRoleTitle}` : ''}`;
    const fullPrompt = buildMasterProspectingPrompt(companySpec);
    await navigator.clipboard.writeText(fullPrompt);
    setCopiedDeepPrompt(true);
    setFeedback(`Copied Master Research Prompt for ${company.companyName}.`);
    setTimeout(() => setCopiedDeepPrompt(false), 2500);
  }

  async function handleCheckLinks() {
    if (!company) return;
    setCheckingLinks(true);
    setError(null);
    try {
      const res = await fetch(`/api/companies/${company.id}/check-links`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Link check failed');
      } else {
        setCompany((prev) =>
          prev
            ? {
                ...prev,
                linkHealthJson: json.company.linkHealthJson,
                linksLastCheckedAt: json.company.linksLastCheckedAt,
                jobOpenings: json.company.jobOpenings,
              }
            : json.company
        );
        setFeedback('Checked public URLs for HTTP status and redirects.');
        onUpdated?.();
      }
    } catch {
      setError('Network error checking links');
    } finally {
      setCheckingLinks(false);
    }
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!company) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/companies/${company.id}/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleTitle: jobRoleTitle,
          jobUrl: jobUrlInput || null,
          workMode: jobWorkMode,
          applicationDeadline: jobDeadline || null,
          applicationStatus: jobAppStatus,
          isPrimary: jobIsPrimary,
          notes: jobNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to add role');
      } else {
        setShowJobForm(false);
        setJobRoleTitle('');
        setJobUrlInput('');
        setJobDeadline('');
        setJobNotes('');
        await loadCompany(company.id);
        setFeedback('Added role opening.');
        onUpdated?.();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateJob(job: JobOpeningRecord, updates: Record<string, unknown>) {
    if (!company) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/companies/${company.id}/jobs/${job.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        await loadCompany(company.id);
        onUpdated?.();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteJob(jobId: string) {
    if (!company) return;
    setSaving(true);
    try {
      await fetch(`/api/companies/${company.id}/jobs/${jobId}`, {
        method: 'DELETE',
      });
      await loadCompany(company.id);
      onUpdated?.();
    } finally {
      setSaving(false);
    }
  }

  let linkHealth: Record<string, LinkHealthEntry> = {};
  if (company?.linkHealthJson) {
    try {
      linkHealth = JSON.parse(company.linkHealthJson);
    } catch {
      linkHealth = {};
    }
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

  const inputClass =
    'mt-1 w-full rounded border border-neutral-800 bg-black px-2.5 py-1 text-xs text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none';

  const content = (
    <div className="flex h-full flex-col bg-neutral-950 text-white">
      {/* Top Bar */}
      <div className="flex items-start justify-between border-b border-neutral-800 px-5 py-4">
        <div className="min-w-0 pr-3">
          {company ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-white">
                  {company.companyName}
                </h2>
                <CategoryBadge code={company.categoryCode} />
                <PriorityBadge priority={company.priority} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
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
            <div className="text-sm text-neutral-400">Loading company...</div>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {!embedded && company && (
            <Link
              href={`/companies/${company.id}`}
              className="rounded p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white"
              title="Open full page view"
            >
              <Maximize2 className="h-4 w-4" />
            </Link>
          )}
          {!embedded && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white"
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
          <div className="py-12 text-center text-sm text-neutral-400">
            Loading company details...
          </div>
        )}
        {error && (
          <div className="rounded-md border border-rose-800 bg-rose-950/70 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}
        {feedback && (
          <div className="rounded-md border border-emerald-800 bg-emerald-950/70 px-3 py-2 text-xs text-emerald-300">
            {feedback}
          </div>
        )}

        {company && (
          <>
            {/* Claude Brief & Link Check Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-800 bg-neutral-900 p-3">
              <div className="flex flex-wrap items-center gap-2">
                {company.jobOpenings && company.jobOpenings.length > 1 && (
                  <select
                    value={selectedBriefJobId}
                    onChange={(e) => setSelectedBriefJobId(e.target.value)}
                    className="rounded border border-neutral-800 bg-black px-2 py-1 text-xs text-neutral-200"
                  >
                    {company.jobOpenings.map((j) => (
                      <option key={j.id} value={j.id}>
                        Role: {j.roleTitle}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleCopyClaudeBrief}
                  className="inline-flex items-center gap-1.5 rounded-md bg-white text-black font-semibold px-3 py-1.5 text-xs font-medium hover:bg-neutral-200"
                >
                  {copiedClaude ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedClaude ? 'Copied Brief for Claude' : 'Copy Brief for Claude'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyDeepResearchPrompt}
                  className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
                >
                  {copiedDeepPrompt ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedDeepPrompt ? 'Copied Deep Research Prompt' : 'Copy Deep Research Prompt'}
                </button>
              </div>
              <button
                type="button"
                disabled={checkingLinks}
                onClick={handleCheckLinks}
                className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-800 disabled:opacity-50"
              >
                <Link2 className="h-3.5 w-3.5" />
                {checkingLinks ? 'Checking URLs...' : 'Check Links'}
              </button>
            </div>

            {/* Classification warning if REVIEW_REQUIRED */}
            {company.categoryCode === 'REVIEW_REQUIRED' && (
              <div className="rounded-md border border-amber-800/80 bg-amber-950/50 p-3 text-xs text-amber-200">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Categorisation Review Required
                </div>
                <p className="mt-1 text-amber-200/90">
                  {company.classificationReason ||
                    'Incomplete or conflicting country / employee band data. Select a Category Code below once verified.'}
                </p>
              </div>
            )}

            {/* Move On Confirmation Suggestion */}
            {company.computedFollowUp?.moveOnSuggested && (
              <div className="rounded-md border border-amber-700 bg-amber-950/60 p-3.5 text-xs text-amber-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-amber-300">
                      Suggested: No response — move on
                    </div>
                    <p className="mt-0.5 text-amber-200/90">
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
                    className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500"
                  >
                    Confirm Move On
                  </button>
                </div>
              </div>
            )}

            {/* International eligibility alert */}
            {isInternational && (
              <div className="flex items-center justify-between rounded-md border border-neutral-800 bg-black px-3 py-2 text-xs">
                <span className="font-medium text-neutral-300">
                  India Applicant Eligibility (International company):
                </span>
                <span
                  className={`rounded border px-2 py-0.5 font-medium ${
                    company.indiaApplicantEligibility === 'Eligible'
                      ? 'border-emerald-800 bg-emerald-950/70 text-emerald-300'
                      : company.indiaApplicantEligibility === 'Not eligible'
                      ? 'border-rose-800 bg-rose-950/70 text-rose-300'
                      : 'border-amber-800 bg-amber-950/70 text-amber-300'
                  }`}
                >
                  {company.indiaApplicantEligibility || 'Unclear'}
                </span>
              </div>
            )}

            {/* Key Links & Verification Dates */}
            <section className="rounded-lg border border-neutral-800 bg-black/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Links & Primary Opening
                </h3>
                <InternshipStatusBadge status={company.internshipStatus} />
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-neutral-400">Official Website:</span>{' '}
                  <SafeExternalLink url={company.websiteUrl} />
                  <LinkHealthBadge entry={linkHealth.websiteUrl} />
                </div>
                <div>
                  <span className="text-neutral-400">Careers Page:</span>{' '}
                  <SafeExternalLink url={company.careersUrl} />
                  <LinkHealthBadge entry={linkHealth.careersUrl} />
                </div>
                <div>
                  <span className="text-neutral-400">Company LinkedIn:</span>{' '}
                  <SafeExternalLink url={company.companyLinkedInUrl} />
                </div>
                <div>
                  <span className="text-neutral-400">Job URL:</span>{' '}
                  <SafeExternalLink url={company.jobUrl} />
                  <LinkHealthBadge entry={linkHealth.jobUrl} />
                </div>
                <div>
                  <span className="text-neutral-400">Role Title:</span>{' '}
                  <span className="font-medium text-white">
                    {company.internshipRoleTitle || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400">Work Mode / Location:</span>{' '}
                  <span className="text-neutral-200">
                    {company.workMode || 'Unknown'}
                    {company.jobLocation ? ` (${company.jobLocation})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400">Opening Verified Date:</span>{' '}
                  <span className="text-neutral-200">
                    {company.openingLastVerifiedDate || 'Not verified'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400">Application Deadline:</span>{' '}
                  <span className="text-neutral-200">
                    {company.applicationDeadline || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400">Headcount Source:</span>{' '}
                  <SafeExternalLink url={company.headcountSourceUrl} />
                </div>
                <div>
                  <span className="text-neutral-400">Opening Source:</span>{' '}
                  <SafeExternalLink url={company.openingSourceUrl} />
                </div>
                <div>
                  <span className="text-neutral-400">Research Source 1:</span>{' '}
                  <SafeExternalLink url={company.researchSourceUrl1} />
                </div>
                <div>
                  <span className="text-neutral-400">Research Source 2:</span>{' '}
                  <SafeExternalLink url={company.researchSourceUrl2} />
                </div>
              </div>

              {(company.productOrServiceDesc ||
                company.relevantTeamsOrRoles ||
                company.techStackOrTools ||
                company.whyCompanyFitsProfile) && (
                <div className="mt-3 space-y-1.5 border-t border-neutral-800 pt-3 text-xs text-neutral-300">
                  {company.productOrServiceDesc && (
                    <p>
                      <span className="font-medium text-neutral-400">Product: </span>
                      {company.productOrServiceDesc}
                    </p>
                  )}
                  {company.relevantTeamsOrRoles && (
                    <p>
                      <span className="font-medium text-neutral-400">Teams / Roles: </span>
                      {company.relevantTeamsOrRoles}
                    </p>
                  )}
                  {company.techStackOrTools && (
                    <p>
                      <span className="font-medium text-neutral-400">Tech Stack: </span>
                      {company.techStackOrTools}
                    </p>
                  )}
                  {company.whyCompanyFitsProfile && (
                    <p>
                      <span className="font-medium text-neutral-400">Fit Rationale: </span>
                      {company.whyCompanyFitsProfile}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Multi-Role Openings (JobOpening) */}
            <section className="rounded-lg border border-neutral-800 bg-black/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-neutral-400" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                    Roles & Openings ({company.jobOpenings?.length ?? 0})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowJobForm(!showJobForm)}
                  className="inline-flex items-center gap-1 rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Role
                </button>
              </div>

              {showJobForm && (
                <form
                  onSubmit={handleCreateJob}
                  className="mb-3 space-y-2 rounded-md border border-neutral-800 bg-neutral-950 p-3 text-xs"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      required
                      value={jobRoleTitle}
                      onChange={(e) => setJobRoleTitle(e.target.value)}
                      placeholder="Role title (e.g. ML Engineering Intern)"
                      className="rounded border border-neutral-800 bg-black px-2.5 py-1.5 text-white placeholder:text-neutral-500"
                    />
                    <input
                      value={jobUrlInput}
                      onChange={(e) => setJobUrlInput(e.target.value)}
                      placeholder="Job URL (https://...)"
                      className="rounded border border-neutral-800 bg-black px-2.5 py-1.5 text-white placeholder:text-neutral-500"
                    />
                    <select
                      value={jobWorkMode}
                      onChange={(e) => setJobWorkMode(e.target.value)}
                      className="rounded border border-neutral-800 bg-black px-2 py-1.5 text-white"
                    >
                      {DROPDOWNS.Work_Mode.map((w) => (
                        <option key={w} value={w}>{w}</option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={jobDeadline}
                      onChange={(e) => setJobDeadline(e.target.value)}
                      className="rounded border border-neutral-800 bg-black px-2 py-1.5 text-white"
                    />
                    <select
                      value={jobAppStatus}
                      onChange={(e) => setJobAppStatus(e.target.value)}
                      className="rounded border border-neutral-800 bg-black px-2 py-1.5 text-white"
                    >
                      {JOB_APPLICATION_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-2 text-neutral-300">
                      <input
                        type="checkbox"
                        checked={jobIsPrimary}
                        onChange={(e) => setJobIsPrimary(e.target.checked)}
                      />
                      Set as primary company role
                    </label>
                  </div>
                  <input
                    value={jobNotes}
                    onChange={(e) => setJobNotes(e.target.value)}
                    placeholder="Role notes..."
                    className="w-full rounded border border-neutral-800 bg-black px-2.5 py-1.5 text-white placeholder:text-neutral-500"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowJobForm(false)}
                      className="rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-neutral-200"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded bg-white text-black font-semibold px-3 py-1 font-medium hover:bg-neutral-200"
                    >
                      Save Role
                    </button>
                  </div>
                </form>
              )}

              {(!company.jobOpenings || company.jobOpenings.length === 0) ? (
                <p className="text-xs text-neutral-500">
                  No separate JobOpening rows yet. Add roles here when tracking multiple tracks under {company.companyName}.
                </p>
              ) : (
                <div className="space-y-2">
                  {company.jobOpenings.map((job) => (
                    <div
                      key={job.id}
                      className="flex flex-col justify-between gap-2 rounded-md border border-neutral-800 bg-neutral-950 p-2.5 text-xs sm:flex-row sm:items-center"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white">{job.roleTitle}</span>
                          {job.isPrimary && (
                            <span className="rounded border border-neutral-700 bg-neutral-900 px-1.5 py-0.5 text-[10px] font-medium text-neutral-200">
                              Primary
                            </span>
                          )}
                          {job.lastLinkStatus && (
                            <span className="text-[10px] text-neutral-400">
                              ({job.lastLinkStatus})
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-400">
                          {job.jobUrl && <SafeExternalLink url={job.jobUrl} label="Job URL" />}
                          {job.applicationDeadline && <span>Deadline: {job.applicationDeadline}</span>}
                          {job.workMode && <span>{job.workMode}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={job.applicationStatus}
                          onChange={(e) =>
                            handleUpdateJob(job, { applicationStatus: e.target.value })
                          }
                          className="rounded border border-neutral-800 bg-black px-2 py-1 text-[11px] text-neutral-200"
                        >
                          {JOB_APPLICATION_STATUSES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                        {!job.isPrimary && (
                          <button
                            type="button"
                            onClick={() => handleUpdateJob(job, { isPrimary: true })}
                            title="Promote to primary role"
                            className="rounded border border-neutral-800 bg-neutral-900 p-1 text-neutral-300 hover:bg-neutral-800"
                          >
                            <Star className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteJob(job.id)}
                          title="Delete role"
                          className="rounded border border-neutral-800 bg-neutral-900 p-1 text-rose-400 hover:bg-rose-950"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Follow-up Workflow Controls */}
            <section className="rounded-lg border border-neutral-800 bg-black/60 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-neutral-400" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                    Follow-Up Workflow
                  </h3>
                </div>
                <OutreachStatusBadge status={company.outreachStatus} />
              </div>

              <div className="mb-3 grid grid-cols-2 gap-2 rounded-md border border-neutral-800 bg-neutral-950 p-3 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-neutral-400">First Contact</div>
                  <div className="font-medium text-white">
                    {company.firstContactDate || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-neutral-400">Follow-up 1 (+7d)</div>
                  <div className="font-medium text-white">
                    {company.followUp1Due || '—'}{' '}
                    <span className="text-[11px] text-neutral-400">
                      ({company.followUp1Status})
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-neutral-400">Follow-up 2 (+14d)</div>
                  <div className="font-medium text-white">
                    {company.followUp2Due || '—'}{' '}
                    <span className="text-[11px] text-neutral-400">
                      ({company.followUp2Status})
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-neutral-400">Follow-up State</div>
                  <div className="font-semibold text-white">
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
                        resumeVersion: resumeVersion || null,
                        pitchAngle: pitchAngle || null,
                      },
                      'Initial email logged; Follow-up 1 (+7d) and Follow-up 2 (+14d) scheduled.'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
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
                        resumeVersion: resumeVersion || null,
                        pitchAngle: pitchAngle || null,
                      },
                      'LinkedIn outreach logged; Follow-up 1 (+7d) and Follow-up 2 (+14d) scheduled.'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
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
                  className="inline-flex items-center gap-1 rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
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
                  className="inline-flex items-center gap-1 rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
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
                  className="inline-flex items-center gap-1 rounded border border-emerald-800 bg-emerald-950/70 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-900/70"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Log Reply (Stop Reminders)
                </button>
              </div>

              {/* Editable CRM & Follow-up Fields */}
              <div className="grid grid-cols-1 gap-3 border-t border-neutral-800 pt-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Category Code
                  </label>
                  <select
                    value={categoryCode}
                    onChange={(e) => setCategoryCode(e.target.value)}
                    className={inputClass}
                  >
                    {DROPDOWNS.Category_Code.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Internship Status
                  </label>
                  <select
                    value={internshipStatus}
                    onChange={(e) => setInternshipStatus(e.target.value)}
                    className={inputClass}
                  >
                    {DROPDOWNS.Internship_Status.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className={inputClass}
                  >
                    {DROPDOWNS.Priority.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Outreach Status
                  </label>
                  <select
                    value={outreachStatus}
                    onChange={(e) => setOutreachStatus(e.target.value)}
                    className={inputClass}
                  >
                    {DROPDOWNS.Outreach_Status.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Outcome
                  </label>
                  <select
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    className={inputClass}
                  >
                    {DROPDOWNS.Outcome.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    India Eligibility
                  </label>
                  <select
                    value={indiaEligibility}
                    onChange={(e) => setIndiaEligibility(e.target.value)}
                    className={inputClass}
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
                  <label className="block text-[11px] font-medium text-neutral-400">
                    First Contact Date
                  </label>
                  <input
                    type="date"
                    value={firstContactDate}
                    onChange={(e) => setFirstContactDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Follow-up 1 Due
                  </label>
                  <input
                    type="date"
                    value={followUp1Due}
                    onChange={(e) => setFollowUp1Due(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Follow-up 2 Due
                  </label>
                  <input
                    type="date"
                    value={followUp2Due}
                    onChange={(e) => setFollowUp2Due(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Contact Strategy Helper & Claude Tailoring Tracking */}
            <section className="rounded-lg border border-neutral-800 bg-black/60 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Contact Strategy & Claude Tailoring Tracking
                </h3>
                <Link
                  href={`/playbook#${company.categoryCode === 'REVIEW_REQUIRED' ? 'categories' : company.categoryCode}`}
                  className="text-[11px] font-medium text-neutral-300 hover:text-white hover:underline"
                >
                  Open Playbook →
                </Link>
              </div>
              {guidance && (
                <div className="mb-3 rounded-md border border-neutral-800 bg-neutral-950 p-3 text-xs text-neutral-300">
                  <div className="font-medium text-white">
                    {guidance.matchedBandLabel}: {guidance.primaryRoles}
                  </div>
                  <div className="mt-1 text-neutral-400">
                    Secondary route: {guidance.secondaryRoute}
                  </div>
                  <div className="mt-1 flex items-start gap-1.5 text-[11px] text-neutral-400">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <span>{guidance.emailSafetyNote}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Tailored Resume Version (Claude)
                  </label>
                  <input
                    value={resumeVersion}
                    onChange={(e) => setResumeVersion(e.target.value)}
                    placeholder="e.g. Backend-Distributed-v2"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Pitch Angle (Claude)
                  </label>
                  <input
                    value={pitchAngle}
                    onChange={(e) => setPitchAngle(e.target.value)}
                    placeholder="e.g. OSS PR note / Product feedback"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Contact Name
                  </label>
                  <input
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Verified public contact name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Contact Title / Role
                  </label>
                  <input
                    value={contactTitle}
                    onChange={(e) => setContactTitle(e.target.value)}
                    placeholder={company.recommendedContactRole || 'e.g. Engineering Manager'}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Contact LinkedIn URL
                  </label>
                  <input
                    value={contactLinkedInUrl}
                    onChange={(e) => setContactLinkedInUrl(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Public Professional Email
                  </label>
                  <input
                    value={publicEmail}
                    onChange={(e) => setPublicEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Email Verification Status
                  </label>
                  <select
                    value={emailVerif}
                    onChange={(e) => setEmailVerif(e.target.value)}
                    className={inputClass}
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
                <label className="block text-[11px] font-medium text-neutral-400">
                  Owner Notes
                </label>
                <textarea
                  rows={2}
                  value={ownerNotes}
                  onChange={(e) => setOwnerNotes(e.target.value)}
                  className={inputClass}
                />
              </div>

              {company.researchNotes && (
                <div className="mt-2 rounded border border-neutral-800 bg-neutral-950 p-2 text-xs text-neutral-300">
                  <span className="font-medium text-neutral-200">Research Notes: </span>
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
                      resumeVersion: resumeVersion || null,
                      pitchAngle: pitchAngle || null,
                      ownerNotes: ownerNotes || null,
                    })
                  }
                  className="rounded-md bg-white text-black font-semibold px-3.5 py-1.5 text-xs font-medium hover:bg-neutral-200 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Company Changes'}
                </button>
              </div>
            </section>

            {/* Activity History & Manual Activity Logger */}
            <section className="rounded-lg border border-neutral-800 bg-black/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Follow-Up Activity Log ({company.activities?.length ?? 0})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowActivityForm(!showActivityForm)}
                  className="inline-flex items-center gap-1 rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-200 hover:bg-neutral-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Activity
                </button>
              </div>

              {showActivityForm && (
                <form
                  onSubmit={handleAddActivity}
                  className="mb-4 space-y-2.5 rounded-md border border-neutral-800 bg-neutral-950 p-3 text-xs"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div>
                      <label className="block font-medium text-neutral-400">Date</label>
                      <input
                        type="date"
                        required
                        value={actDate}
                        onChange={(e) => setActDate(e.target.value)}
                        className="mt-0.5 w-full rounded border border-neutral-800 bg-black px-2 py-1 text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-neutral-400">
                        Activity Type
                      </label>
                      <select
                        value={actType}
                        onChange={(e) => setActType(e.target.value)}
                        className="mt-0.5 w-full rounded border border-neutral-800 bg-black px-2 py-1 text-white"
                      >
                        {DROPDOWNS.Activity_Type.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-neutral-400">Channel</label>
                      <select
                        value={actChannel}
                        onChange={(e) => setActChannel(e.target.value)}
                        className="mt-0.5 w-full rounded border border-neutral-800 bg-black px-2 py-1 text-white"
                      >
                        {DROPDOWNS.Channel.map((ch) => (
                          <option key={ch} value={ch}>
                            {ch}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-neutral-400">
                        Reply Status
                      </label>
                      <select
                        value={actReplyStatus}
                        onChange={(e) => setActReplyStatus(e.target.value)}
                        className="mt-0.5 w-full rounded border border-neutral-800 bg-black px-2 py-1 text-white"
                      >
                        {DROPDOWNS.Reply_Status.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-neutral-400">Outcome</label>
                      <select
                        value={actOutcome}
                        onChange={(e) => setActOutcome(e.target.value)}
                        className="mt-0.5 w-full rounded border border-neutral-800 bg-black px-2 py-1 text-white"
                      >
                        {DROPDOWNS.Outcome.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-neutral-400">
                        Override Next Follow-Up Date
                      </label>
                      <input
                        type="date"
                        value={actNextDate}
                        onChange={(e) => setActNextDate(e.target.value)}
                        className="mt-0.5 w-full rounded border border-neutral-800 bg-black px-2 py-1 text-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      value={actSubject}
                      onChange={(e) => setActSubject(e.target.value)}
                      placeholder="Subject / Message Reference"
                      className="rounded border border-neutral-800 bg-black px-2 py-1 text-white placeholder:text-neutral-500"
                    />
                    <input
                      value={actProofUrl}
                      onChange={(e) => setActProofUrl(e.target.value)}
                      placeholder="Proof / Thread URL (https://...)"
                      className="rounded border border-neutral-800 bg-black px-2 py-1 text-white placeholder:text-neutral-500"
                    />
                    <input
                      value={actResumeVer}
                      onChange={(e) => setActResumeVer(e.target.value)}
                      placeholder="Resume version used"
                      className="rounded border border-neutral-800 bg-black px-2 py-1 text-white placeholder:text-neutral-500"
                    />
                    <input
                      value={actPitchAngle}
                      onChange={(e) => setActPitchAngle(e.target.value)}
                      placeholder="Pitch angle used"
                      className="rounded border border-neutral-800 bg-black px-2 py-1 text-white placeholder:text-neutral-500"
                    />
                  </div>
                  <input
                    value={actSummary}
                    onChange={(e) => setActSummary(e.target.value)}
                    placeholder="Short summary of outreach or reply..."
                    className="w-full rounded border border-neutral-800 bg-black px-2 py-1 text-white placeholder:text-neutral-500"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      value={actNextAction}
                      onChange={(e) => setActNextAction(e.target.value)}
                      placeholder="Next action"
                      className="rounded border border-neutral-800 bg-black px-2 py-1 text-white placeholder:text-neutral-500"
                    />
                    <input
                      value={actNotes}
                      onChange={(e) => setActNotes(e.target.value)}
                      placeholder="Notes"
                      className="rounded border border-neutral-800 bg-black px-2 py-1 text-white placeholder:text-neutral-500"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowActivityForm(false)}
                      className="rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-neutral-200 hover:bg-neutral-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded bg-white text-black font-semibold px-3 py-1 font-medium hover:bg-neutral-200"
                    >
                      Save Activity
                    </button>
                  </div>
                </form>
              )}

              {(!company.activities || company.activities.length === 0) ? (
                <p className="text-xs text-neutral-500">
                  No outreach activities logged yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {company.activities.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-md border border-neutral-800 bg-neutral-950 p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {a.activityType}
                          {a.channel ? ` · ${a.channel}` : ''}
                        </span>
                        <span className="text-neutral-400">{a.activityDate || 'No date'}</span>
                      </div>
                      {a.subjectOrMessageRef && (
                        <div className="mt-1 font-medium text-neutral-300">
                          Ref: {a.subjectOrMessageRef}
                        </div>
                      )}
                      {a.activitySummary && (
                        <div className="mt-0.5 text-neutral-400">{a.activitySummary}</div>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-neutral-400">
                        {a.replyStatus && <span>Reply: {a.replyStatus}</span>}
                        {a.outcome && <span>Outcome: {a.outcome}</span>}
                        {a.resumeVersion && <span>Resume: {a.resumeVersion}</span>}
                        {a.pitchAngle && <span>Pitch: {a.pitchAngle}</span>}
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
              <section className="rounded-lg border border-neutral-800 bg-black/60 p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  <History className="h-3.5 w-3.5" />
                  Audit Change History
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto text-[11px] text-neutral-400">
                  {company.changeLogs.map((log) => (
                    <div key={log.id} className="flex items-center justify-between gap-2 border-b border-neutral-800 py-1">
                      <div>
                        <span className="font-mono font-medium text-neutral-200">{log.field}</span>:{' '}
                        <span className="text-neutral-500">{log.oldValue || '∅'}</span> →{' '}
                        <span className="text-neutral-200">{log.newValue || '∅'}</span>
                      </div>
                      <span className="shrink-0 text-neutral-500">{log.source}</span>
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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70">
      <div className="flex-1" onClick={onClose} />
      <div className="h-full w-full max-w-3xl border-l border-neutral-800 shadow-2xl">{content}</div>
    </div>
  );
}
