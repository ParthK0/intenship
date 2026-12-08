'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { DROPDOWNS, EMPLOYEE_BAND_OPTIONS } from '@/lib/constants';
import { getLocalDateString } from '@/lib/dates';

export function AddCompanyModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [companyName, setCompanyName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [careersUrl, setCareersUrl] = useState('');
  const [country, setCountry] = useState('India');
  const [cityOrRegion, setCityOrRegion] = useState('');
  const [employeeBand, setEmployeeBand] = useState('');
  const [categoryCode, setCategoryCode] = useState('');
  const [industry, setIndustry] = useState('');
  const [internshipStatus, setInternshipStatus] = useState('Not checked');
  const [internshipRoleTitle, setInternshipRoleTitle] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [indiaApplicantEligibility, setIndiaApplicantEligibility] = useState('Unclear');
  const [researchNotes, setResearchNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateAdded: getLocalDateString(),
          companyName,
          websiteUrl: websiteUrl || null,
          careersUrl: careersUrl || null,
          country: country || null,
          cityOrRegion: cityOrRegion || null,
          employeeBand: employeeBand || null,
          categoryCode: categoryCode || null,
          industry: industry || null,
          internshipStatus,
          internshipRoleTitle: internshipRoleTitle || null,
          jobUrl: jobUrl || null,
          priority,
          indiaApplicantEligibility,
          researchNotes: researchNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to add company');
      } else {
        setCompanyName('');
        setWebsiteUrl('');
        setCareersUrl('');
        setInternshipRoleTitle('');
        setJobUrl('');
        setResearchNotes('');
        onCreated();
        onClose();
      }
    } catch {
      setError('Network error while creating company');
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    'mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xl rounded-lg border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-base font-semibold text-slate-100">Add Company</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-md border border-rose-800 bg-rose-950/70 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300">
                Company Name *
              </label>
              <input
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Hasura"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Official Website URL
              </label>
              <input
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Careers URL
              </label>
              <input
                value={careersUrl}
                onChange={(e) => setCareersUrl(e.target.value)}
                placeholder="https://example.com/careers"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Country</label>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India / United States / Germany"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">City / Region</label>
              <input
                value={cityOrRegion}
                onChange={(e) => setCityOrRegion(e.target.value)}
                placeholder="Bengaluru / San Francisco"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Employee Band
              </label>
              <select
                value={employeeBand}
                onChange={(e) => setEmployeeBand(e.target.value)}
                className={inputClass}
              >
                <option value="">Unknown / Auto-review</option>
                {EMPLOYEE_BAND_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Category Code (blank = auto-infer)
              </label>
              <select
                value={categoryCode}
                onChange={(e) => setCategoryCode(e.target.value)}
                className={inputClass}
              >
                <option value="">Auto-categorize from Country + Band</option>
                {DROPDOWNS.Category_Code.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Industry</label>
              <input
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Developer Tools / Fintech / AI"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Priority</label>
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
              <label className="block text-xs font-medium text-slate-300">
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
              <label className="block text-xs font-medium text-slate-300">
                India Applicant Eligibility
              </label>
              <select
                value={indiaApplicantEligibility}
                onChange={(e) => setIndiaApplicantEligibility(e.target.value)}
                className={inputClass}
              >
                {DROPDOWNS.India_Applicant_Eligibility.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Internship Role Title
              </label>
              <input
                value={internshipRoleTitle}
                onChange={(e) => setInternshipRoleTitle(e.target.value)}
                placeholder="Software Engineering Intern"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Job URL</label>
              <input
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://example.com/jobs/intern"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300">
                Research Notes
              </label>
              <textarea
                rows={2}
                value={researchNotes}
                onChange={(e) => setResearchNotes(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Create Company'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
