'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Download,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import type { ImportPreviewResult } from '@/lib/importer';
import type { DuplicateResolutionAction } from '@/app/api/import/confirm/route';
import { CategoryBadge } from '@/components/StatusBadge';

interface ImportBatchRecord {
  id: string;
  filename: string;
  companiesSheet: string | null;
  activitiesSheet: string | null;
  totalRows: number;
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  invalidCount: number;
  activitiesImportedCount: number;
  createdAt: string;
}

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [companiesSheet, setCompaniesSheet] = useState<string>('');
  const [activitiesSheet, setActivitiesSheet] = useState<string>('');
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, DuplicateResolutionAction>>({});
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [committedBatch, setCommittedBatch] = useState<ImportBatchRecord | null>(null);
  const [batches, setBatches] = useState<ImportBatchRecord[]>([]);

  async function loadBatches() {
    const res = await fetch('/api/import/batches');
    const json = await res.json();
    setBatches(json.batches || []);
  }

  useEffect(() => {
    loadBatches();
  }, []);

  async function runPreview(
    targetFile: File,
    compSheet?: string,
    actSheet?: string
  ) {
    setLoadingPreview(true);
    setError(null);
    setCommittedBatch(null);
    try {
      const fd = new FormData();
      fd.append('file', targetFile);
      if (compSheet) fd.append('companiesSheet', compSheet);
      if (actSheet) fd.append('activitiesSheet', actSheet);

      const res = await fetch('/api/import/preview', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to preview workbook');
        setPreview(null);
      } else {
        const p: ImportPreviewResult = json.preview;
        setPreview(p);
        setCompaniesSheet(p.companiesSheet || '');
        setActivitiesSheet(p.activitiesSheet || '');
        const initialRes: Record<string, DuplicateResolutionAction> = {};
        for (const dup of p.duplicates) {
          initialRes[String(dup.rowNumber)] = dup.recommendedAction;
        }
        setResolutions(initialRes);
      }
    } catch {
      setError('Network error while previewing workbook');
    } finally {
      setLoadingPreview(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0];
    if (!chosen) return;
    setFile(chosen);
    runPreview(chosen);
  }

  function downloadErrorReport(format: 'csv' | 'json') {
    if (!preview || preview.invalidRows.length === 0) return;
    let content = '';
    let mime = 'application/json';
    let ext = 'json';

    if (format === 'json') {
      content = JSON.stringify(preview.invalidRows, null, 2);
    } else {
      mime = 'text/csv;charset=utf-8';
      ext = 'csv';
      const lines = ['Sheet,Row_Number,Identifier,Errors'];
      for (const r of preview.invalidRows) {
        const errText = r.errors.join(' | ').replace(/"/g, '""');
        const ident = r.identifier.replace(/"/g, '""');
        lines.push(`${r.sheet},${r.rowNumber},"${ident}","${errText}"`);
      }
      content = lines.join('\r\n');
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `import-validation-errors.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleConfirmImport() {
    if (!file || !preview) return;
    setCommitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (companiesSheet) fd.append('companiesSheet', companiesSheet);
      if (activitiesSheet) fd.append('activitiesSheet', activitiesSheet);
      fd.append('resolutions', JSON.stringify(resolutions));

      const res = await fetch('/api/import/confirm', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Import failed');
      } else {
        setCommittedBatch(json.batch);
        await loadBatches();
        // Refresh preview against updated DB so user sees idempotent state if re-run
        await runPreview(file, companiesSheet, activitiesSheet);
        setCommittedBatch(json.batch);
      }
    } catch {
      setError('Network error during import commit');
    } finally {
      setCommitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Excel Workbook Importer</h1>
        <p className="text-sm text-slate-500">
          Upload an <code className="font-mono text-xs">.xlsx</code> file matching the canonical template. Preview validation, categorisation, and duplicate matches before writing to the database.
        </p>
      </div>

      {/* Step 1: Upload */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-4 hover:border-slate-400 hover:bg-slate-100/70 flex-1">
            <Upload className="h-5 w-5 text-slate-500 shrink-0" />
            <div>
              <div className="text-sm font-medium text-slate-900">
                {file ? file.name : 'Choose .xlsx workbook to preview'}
              </div>
              <div className="text-xs text-slate-500">
                Supports Companies_Import and Follow_Up_Log sheets; blank template rows are ignored automatically.
              </div>
            </div>
            <input
              type="file"
              accept=".xlsx"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {preview && (
            <div className="grid grid-cols-1 gap-2 sm:w-80">
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Companies Sheet
                </label>
                <select
                  value={companiesSheet}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCompaniesSheet(next);
                    if (file) runPreview(file, next, activitiesSheet);
                  }}
                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">(None)</option>
                  {preview.sheetNames.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Follow-Up Log Sheet
                </label>
                <select
                  value={activitiesSheet}
                  onChange={(e) => {
                    const next = e.target.value;
                    setActivitiesSheet(next);
                    if (file) runPreview(file, companiesSheet, next);
                  }}
                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">(None)</option>
                  {preview.sheetNames.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {loadingPreview && (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            Parsing and validating workbook...
          </div>
        )}
        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
        {committedBatch && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                Import batch saved for <strong>{committedBatch.filename}</strong>:{' '}
                {committedBatch.importedCount} imported, {committedBatch.updatedCount} updated,{' '}
                {committedBatch.skippedCount} skipped, {committedBatch.activitiesImportedCount} activities added.
              </span>
            </div>
            <Link
              href="/companies"
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
            >
              View Companies <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* Step 2: Preview Summary */}
      {preview && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] text-slate-500">Non-blank Rows</div>
              <div className="mt-1 text-xl font-semibold text-slate-900">
                {preview.totalCompanyRows}
              </div>
              <div className="text-[11px] text-slate-400">
                {preview.blankRowsIgnored} blank ignored
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] text-slate-500">Valid New</div>
              <div className="mt-1 text-xl font-semibold text-emerald-700">
                {preview.validNewCompanies.length}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] text-slate-500">Duplicates Found</div>
              <div className="mt-1 text-xl font-semibold text-amber-700">
                {preview.duplicates.length}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] text-slate-500">Invalid Rows</div>
              <div className="mt-1 text-xl font-semibold text-rose-700">
                {preview.invalidRows.length}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] text-slate-500">Activity Rows</div>
              <div className="mt-1 text-xl font-semibold text-indigo-700">
                {preview.validActivities.filter((a) => !a.isDuplicateActivity).length}
              </div>
              <div className="text-[11px] text-slate-400">
                {preview.duplicateActivityCount} already logged
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] text-slate-500">Headers Matched</div>
              <div className="mt-1 text-xl font-semibold text-slate-800">
                {preview.detectedCompanyHeaders.length}/49
              </div>
            </div>
          </div>

          {/* Fields Preview */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
            <div className="font-semibold text-slate-800">
              Fields populated in this batch ({preview.fieldsToImport.length})
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {preview.fieldsToImport.length === 0 ? (
                <span className="text-slate-500">No populated company fields detected.</span>
              ) : (
                preview.fieldsToImport.map((f) => (
                  <span
                    key={f}
                    className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                  >
                    {f}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Invalid Rows & Downloadable Error Report */}
          {preview.invalidRows.length > 0 && (
            <section className="rounded-lg border border-rose-200 bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
                  <AlertCircle className="h-4 w-4" />
                  Validation Errors ({preview.invalidRows.length} row(s))
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadErrorReport('csv')}
                    className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Error Report (.csv)
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadErrorReport('json')}
                    className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Error Report (.json)
                  </button>
                </div>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-rose-100 text-xs">
                {preview.invalidRows.map((err, idx) => (
                  <div key={idx} className="py-2">
                    <span className="font-mono font-semibold text-rose-900">
                      {err.sheet} Row {err.rowNumber} ({err.identifier})
                    </span>
                    <ul className="mt-0.5 list-disc pl-5 text-rose-700">
                      {err.errors.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Duplicates & Field-level Comparison */}
          {preview.duplicates.length > 0 && (
            <section className="rounded-lg border border-amber-200 bg-white p-4 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Duplicate & Probable Match Review ({preview.duplicates.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Manually edited values and existing outreach history are protected when choosing &ldquo;Update (preserve manual edits)&rdquo;.
                </p>
              </div>

              <div className="space-y-3">
                {preview.duplicates.map((dup) => (
                  <div
                    key={dup.rowNumber}
                    className="rounded-md border border-slate-200 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-900">
                          Row {dup.rowNumber}: {dup.incoming.companyName}
                        </span>{' '}
                        <span className="text-slate-500">
                          → matches existing{' '}
                          <strong>{dup.existingCompanyName}</strong> ({dup.existingRecordId})
                        </span>
                        <div className="mt-0.5 text-[11px] text-amber-800">
                          {dup.matchReason}
                        </div>
                      </div>

                      <select
                        value={resolutions[String(dup.rowNumber)] ?? dup.recommendedAction}
                        onChange={(e) =>
                          setResolutions((prev) => ({
                            ...prev,
                            [String(dup.rowNumber)]: e.target
                              .value as DuplicateResolutionAction,
                          }))
                        }
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                      >
                        <option value="skip">Skip duplicate (keep existing)</option>
                        <option value="update_preserve_manual">
                          Update existing (preserve manual edits & outreach)
                        </option>
                        <option value="overwrite_all">
                          Overwrite existing non-empty fields
                        </option>
                        <option value="create_new">
                          Create separate company record
                        </option>
                      </select>
                    </div>

                    {dup.diffs.length === 0 ? (
                      <div className="mt-2 text-[11px] text-slate-500">
                        Exact match with no differing fields (re-import is idempotent).
                      </div>
                    ) : (
                      <div className="mt-2 overflow-x-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <th className="py-1 pr-3">Field</th>
                              <th className="py-1 pr-3">Existing Value</th>
                              <th className="py-1 pr-3">Incoming Value</th>
                              <th className="py-1">Protection</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {dup.diffs.map((d) => (
                              <tr key={d.field}>
                                <td className="py-1 pr-3 font-mono text-slate-800">
                                  {d.header}
                                </td>
                                <td className="py-1 pr-3 text-slate-600">
                                  {d.existingValue || '—'}
                                </td>
                                <td className="py-1 pr-3 text-indigo-700">
                                  {d.incomingValue || '—'}
                                </td>
                                <td className="py-1">
                                  {d.isManuallyEdited ? (
                                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                      Manually edited
                                    </span>
                                  ) : d.isOutreachProtected ? (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                                      Outreach history
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">Updatable</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* New Valid Companies Preview Table */}
          {preview.validNewCompanies.length > 0 && (
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="mb-2 text-sm font-semibold text-slate-900">
                Valid New Companies Ready to Import ({preview.validNewCompanies.length})
              </h2>
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                    <tr>
                      <th className="px-2.5 py-2">Row</th>
                      <th className="px-2.5 py-2">Company</th>
                      <th className="px-2.5 py-2">Assigned Category</th>
                      <th className="px-2.5 py-2">Country / Band</th>
                      <th className="px-2.5 py-2">Website</th>
                      <th className="px-2.5 py-2">Classification Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.validNewCompanies.map((row) => (
                      <tr key={row.rowNumber}>
                        <td className="px-2.5 py-2 font-mono text-slate-500">
                          {row.rowNumber}
                        </td>
                        <td className="px-2.5 py-2 font-medium text-slate-900">
                          {row.data.companyName}
                        </td>
                        <td className="px-2.5 py-2">
                          <CategoryBadge code={row.data.categoryCode || 'REVIEW_REQUIRED'} />
                        </td>
                        <td className="px-2.5 py-2 text-slate-600">
                          {row.data.country || '—'} · {row.data.employeeBand || '—'}
                        </td>
                        <td className="px-2.5 py-2 text-slate-600">
                          {row.data.websiteUrl || '—'}
                        </td>
                        <td className="px-2.5 py-2 text-[11px] text-slate-500">
                          {row.data.classificationReason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Explicit Confirm Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Nothing has been written to the database yet. Confirm below to commit this batch.
            </div>
            <button
              type="button"
              disabled={committing || (preview.totalCompanyRows === 0 && preview.validActivities.length === 0)}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {committing ? 'Importing...' : 'Confirm & Import to Database'}
            </button>
          </div>
        </div>
      )}

      {/* Import Batch History */}
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Import Batch History</h2>
        {batches.length === 0 ? (
          <p className="text-xs text-slate-500">No import batches recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Filename</th>
                  <th className="py-2 pr-4">Sheets</th>
                  <th className="py-2 pr-4">Rows</th>
                  <th className="py-2 pr-4">Imported</th>
                  <th className="py-2 pr-4">Updated</th>
                  <th className="py-2 pr-4">Skipped</th>
                  <th className="py-2 pr-4">Invalid</th>
                  <th className="py-2 pr-4">Activities</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 pr-4 font-medium text-slate-900">{b.filename}</td>
                    <td className="py-2 pr-4 font-mono text-[11px] text-slate-600">
                      {[b.companiesSheet, b.activitiesSheet].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="py-2 pr-4">{b.totalRows}</td>
                    <td className="py-2 pr-4 text-emerald-700 font-medium">{b.importedCount}</td>
                    <td className="py-2 pr-4 text-indigo-700 font-medium">{b.updatedCount}</td>
                    <td className="py-2 pr-4 text-slate-600">{b.skippedCount}</td>
                    <td className="py-2 pr-4 text-rose-700">{b.invalidCount}</td>
                    <td className="py-2 pr-4 text-slate-700">{b.activitiesImportedCount}</td>
                    <td className="py-2 text-slate-500">
                      {new Date(b.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

