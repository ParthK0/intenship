import * as XLSX from 'xlsx';
import {
  COMPANIES_IMPORT_HEADERS,
  DROPDOWNS,
  FOLLOW_UP_LOG_HEADERS,
} from './constants';
import {
  DATE_COMPANY_FIELDS,
  DbCompanyField,
  EXCEL_TO_DB_COMPANY_FIELD,
  OUTREACH_HISTORY_PROTECTED_FIELDS,
  URL_COMPANY_FIELDS,
} from './companyFields';
import { categorizeCompany } from './categorize';
import { getLocalDateString, parseDateInput } from './dates';
import { computeFollowUpState } from './followup';
import {
  normalizeCompanyName,
  normalizeCountry,
  validateAndNormalizeUrl,
} from './url';
import type { Company } from '@prisma/client';

export interface SheetInspection {
  sheetNames: string[];
  suggestedCompaniesSheet: string | null;
  suggestedActivitiesSheet: string | null;
}

export interface RowError {
  sheet: 'Companies_Import' | 'Follow_Up_Log';
  rowNumber: number;
  identifier: string;
  errors: string[];
}

export interface FieldDiff {
  field: DbCompanyField;
  header: string;
  existingValue: string | null;
  incomingValue: string | null;
  isManuallyEdited: boolean;
  isOutreachProtected: boolean;
}

export interface ParsedCompanyRow {
  rowNumber: number;
  data: Record<DbCompanyField, string | null> & {
    normalizedDomain: string | null;
    normalizedWebsiteUrl: string | null;
    normalizedName: string;
    normalizedCountry: string | null;
    classificationReason: string;
    urlWarnings: string[];
  };
  warnings: string[];
}

export interface DuplicateMatchPreview {
  rowNumber: number;
  incoming: ParsedCompanyRow['data'];
  existingCompanyId: string;
  existingRecordId: string;
  existingCompanyName: string;
  matchType: 'record_id' | 'domain' | 'name_country' | 'probable_name';
  matchConfidence: 'exact' | 'probable';
  matchReason: string;
  diffs: FieldDiff[];
  recommendedAction: 'skip' | 'update_preserve_manual' | 'create_new';
}

export interface ParsedActivityRow {
  rowNumber: number;
  activityId: string;
  recordId: string | null;
  companyName: string;
  activityDate: string | null;
  activityType: string;
  channel: string | null;
  contactName: string | null;
  contactRole: string | null;
  contactDetail: string | null;
  subjectOrMessageRef: string | null;
  activitySummary: string | null;
  replyStatus: string | null;
  nextAction: string | null;
  nextFollowUpDate: string | null;
  outcome: string | null;
  proofOrThreadUrl: string | null;
  notes: string | null;
  isDuplicateActivity: boolean;
}

export interface ImportPreviewResult {
  sheetNames: string[];
  companiesSheet: string | null;
  activitiesSheet: string | null;
  detectedCompanyHeaders: string[];
  missingCompanyHeaders: string[];
  totalCompanyRows: number;
  blankRowsIgnored: number;
  validNewCompanies: ParsedCompanyRow[];
  duplicates: DuplicateMatchPreview[];
  invalidRows: RowError[];
  totalActivityRows: number;
  validActivities: ParsedActivityRow[];
  duplicateActivityCount: number;
  fieldsToImport: string[];
}

function normalizeHeaderKey(h: unknown): string {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

const INTERNSHIP_STATUS_ALIASES: Record<string, string> = {
  'active relevant internship found': 'Open',
  'active internship found': 'Open',
  'relevant internship found': 'Open',
  'internship open': 'Open',
  'openings found': 'Open',
  'no relevant internship opening found': 'No internship opening found',
  'no active internship found': 'No internship opening found',
  'no internship found': 'No internship opening found',
  'no opening found': 'No internship opening found',
  'hiring information unavailable': 'Unclear / needs verification',
  'needs verification': 'Unclear / needs verification',
  'unclear': 'Unclear / needs verification',
  'unknown': 'Unclear / needs verification',
  'unable to verify': 'Unclear / needs verification',
  'no relevant internship': 'No relevant role',
  'no matching role': 'No relevant role',
  'company has other jobs but no relevant internship': 'No relevant role',
  'has other jobs but no relevant internship': 'No relevant role',
};

const WORK_MODE_ALIASES: Record<string, string> = {
  'onsite': 'On-site',
  'on site': 'On-site',
  'in-office': 'On-site',
  'in office': 'On-site',
};

function normalizeEligibilityAlias(lower: string): string | null {
  if (lower.startsWith('not eligible')) return 'Not eligible';
  if (
    lower.startsWith('eligible for india') ||
    lower === 'india-based role' ||
    lower === 'india based role' ||
    lower === 'india location' ||
    lower === 'india locations'
  ) {
    return 'Eligible';
  }
  if (lower === 'unknown' || lower === 'needs verification') return 'Unclear';
  if (lower === 'n/a' || lower === 'na') return 'Not applicable';
  return null;
}

function normalizeEnumMatch(
  raw: string | null,
  allowed: readonly string[],
  fieldName?: string
): { value: string | null; valid: boolean } {
  if (!raw || !raw.trim()) return { value: null, valid: true };
  const cleaned = raw.trim().replace(/[–—]/g, '-');
  const lower = cleaned.toLowerCase();
  const found = allowed.find((opt) => opt.toLowerCase() === lower);
  if (found) return { value: found, valid: true };

  if (fieldName === 'Internship_Status' && INTERNSHIP_STATUS_ALIASES[lower]) {
    return { value: INTERNSHIP_STATUS_ALIASES[lower], valid: true };
  }
  if (fieldName === 'Work_Mode' && WORK_MODE_ALIASES[lower]) {
    return { value: WORK_MODE_ALIASES[lower], valid: true };
  }
  if (fieldName === 'India_Applicant_Eligibility') {
    const mapped = normalizeEligibilityAlias(lower);
    if (mapped) return { value: mapped, valid: true };
  }

  return { value: cleaned, valid: false };
}

function cellToString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return null;
    return getLocalDateString(val);
  }
  const s = String(val).trim();
  return s === '' ? null : s;
}

export function inspectWorkbookBuffer(buffer: Buffer): {
  workbook: XLSX.WorkBook;
  inspection: SheetInspection;
} {
  const workbook = XLSX.read(buffer, {
    type: 'buffer',
    cellDates: true,
    raw: true,
  });
  const sheetNames = workbook.SheetNames;

  const findSheet = (target: string) =>
    sheetNames.find((s) => s.trim().toLowerCase() === target.toLowerCase()) ??
    sheetNames.find((s) => s.trim().toLowerCase().includes(target.toLowerCase().split('_')[0])) ??
    null;

  return {
    workbook,
    inspection: {
      sheetNames,
      suggestedCompaniesSheet:
        sheetNames.find((s) => s.trim().toLowerCase() === 'companies_import') ??
        findSheet('companies'),
      suggestedActivitiesSheet:
        sheetNames.find((s) => s.trim().toLowerCase() === 'follow_up_log') ??
        findSheet('follow_up'),
    },
  };
}

export function buildImportPreview(
  buffer: Buffer,
  options: {
    companiesSheet?: string | null;
    activitiesSheet?: string | null;
    existingCompanies: Company[];
    existingActivityIds: Set<string>;
    today?: string;
  }
): ImportPreviewResult {
  const { workbook, inspection } = inspectWorkbookBuffer(buffer);
  const companiesSheet = options.companiesSheet ?? inspection.suggestedCompaniesSheet;
  const activitiesSheet = options.activitiesSheet ?? inspection.suggestedActivitiesSheet;
  const today = options.today || getLocalDateString();

  const invalidRows: RowError[] = [];
  const validNewCompanies: ParsedCompanyRow[] = [];
  const duplicates: DuplicateMatchPreview[] = [];
  const validActivities: ParsedActivityRow[] = [];

  let detectedCompanyHeaders: string[] = [];
  let missingCompanyHeaders: string[] = [];
  let totalCompanyRows = 0;
  let blankRowsIgnored = 0;
  let totalActivityRows = 0;
  let duplicateActivityCount = 0;

  // Lookup maps for existing DB companies
  const byRecordId = new Map<string, Company>();
  const byDomain = new Map<string, Company>();
  const byNameCountry = new Map<string, Company>();
  const byNameOnly = new Map<string, Company[]>();

  for (const c of options.existingCompanies) {
    byRecordId.set(c.recordId.trim().toLowerCase(), c);
    if (c.normalizedDomain) {
      byDomain.set(c.normalizedDomain.toLowerCase(), c);
    }
    if (c.normalizedName && c.normalizedCountry) {
      byNameCountry.set(`${c.normalizedName}::${c.normalizedCountry}`, c);
    }
    if (c.normalizedName) {
      const list = byNameOnly.get(c.normalizedName) ?? [];
      list.push(c);
      byNameOnly.set(c.normalizedName, list);
    }
  }

  // Track within-sheet duplicates too
  const seenBatchRecordIds = new Map<string, number>();
  const seenBatchDomains = new Map<string, number>();
  const seenBatchNameCountry = new Map<string, number>();
  const seenBatchNamesNoCountry = new Map<string, number>();
  const fieldsUsedSet = new Set<string>();

  if (companiesSheet && workbook.Sheets[companiesSheet]) {
    const ws = workbook.Sheets[companiesSheet];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: null,
      raw: true,
    });

    if (matrix.length > 0) {
      const headerRow = matrix[0] ?? [];
      const colIndexToHeader = new Map<number, (typeof COMPANIES_IMPORT_HEADERS)[number]>();
      const canonicalHeaderLookup = new Map<string, (typeof COMPANIES_IMPORT_HEADERS)[number]>();
      for (const h of COMPANIES_IMPORT_HEADERS) {
        canonicalHeaderLookup.set(normalizeHeaderKey(h), h);
      }

      headerRow.forEach((cell, idx) => {
        const key = normalizeHeaderKey(cell);
        const matched = canonicalHeaderLookup.get(key);
        if (matched) {
          colIndexToHeader.set(idx, matched);
        }
      });

      detectedCompanyHeaders = Array.from(colIndexToHeader.values());
      missingCompanyHeaders = COMPANIES_IMPORT_HEADERS.filter(
        (h) => !detectedCompanyHeaders.includes(h)
      );

      for (let r = 1; r < matrix.length; r++) {
        const rawRow = matrix[r] ?? [];
        const hasAnyValue = rawRow.some((cell) => {
          if (cell === null || cell === undefined) return false;
          return String(cell).trim() !== '';
        });

        if (!hasAnyValue) {
          blankRowsIgnored++;
          continue;
        }

        totalCompanyRows++;
        const rowNumber = r + 1;
        const rowErrors: string[] = [];
        const rowWarnings: string[] = [];

        const rawValues: Partial<Record<DbCompanyField, string | null>> = {};
        for (const [colIdx, header] of colIndexToHeader.entries()) {
          const dbField = EXCEL_TO_DB_COMPANY_FIELD[header];
          const rawCell = rawRow[colIdx];

          if (DATE_COMPANY_FIELDS.includes(dbField)) {
            const parsedDate = parseDateInput(rawCell);
            if (!parsedDate.valid) {
              rowErrors.push(`${header}: ${parsedDate.error}`);
              if (!(dbField in rawValues)) rawValues[dbField] = null;
            } else if (parsedDate.value !== null || !(dbField in rawValues)) {
              rawValues[dbField] = parsedDate.value;
            }
          } else {
            const parsedStr = cellToString(rawCell);
            if (parsedStr !== null || !(dbField in rawValues)) {
              rawValues[dbField] = parsedStr;
            }
          }

          if (rawValues[dbField]) {
            fieldsUsedSet.add(header);
          }
        }

        const companyName = rawValues.companyName?.trim() ?? '';
        if (!companyName) {
          rowErrors.push('Company_Name is required.');
        }

        // URL validation
        let normalizedDomain: string | null = null;
        let normalizedWebsiteUrl: string | null = null;
        const urlWarnings: string[] = [];

        for (const urlField of URL_COMPANY_FIELDS) {
          const val = rawValues[urlField];
          if (!val) continue;
          const res = validateAndNormalizeUrl(val);
          if (!res.valid) {
            rowErrors.push(`${urlField}: ${res.error}`);
          } else if (urlField === 'websiteUrl') {
            if (res.isNonOfficialIdentityDomain) {
              const warn = `Website_URL (${val}) points to a LinkedIn/job-board domain and will not be used as the official primary company domain.`;
              rowWarnings.push(warn);
              urlWarnings.push(warn);
              normalizedWebsiteUrl = res.normalizedUrl;
            } else {
              normalizedDomain = res.normalizedDomain;
              normalizedWebsiteUrl = res.normalizedUrl;
            }
          }
        }

        // Validate dropdown fields (case-insensitive)
        const enumChecks: Array<{
          field: DbCompanyField;
          header: string;
          allowed: readonly string[];
          defaultValue?: string;
        }> = [
          { field: 'internshipStatus', header: 'Internship_Status', allowed: DROPDOWNS.Internship_Status, defaultValue: 'Not checked' },
          { field: 'workMode', header: 'Work_Mode', allowed: DROPDOWNS.Work_Mode },
          { field: 'indiaApplicantEligibility', header: 'India_Applicant_Eligibility', allowed: DROPDOWNS.India_Applicant_Eligibility },
          { field: 'emailVerificationStatus', header: 'Email_Verification_Status', allowed: DROPDOWNS.Email_Verification_Status },
          { field: 'priority', header: 'Priority', allowed: DROPDOWNS.Priority, defaultValue: 'Medium' },
          { field: 'outreachStatus', header: 'Outreach_Status', allowed: DROPDOWNS.Outreach_Status, defaultValue: 'Not contacted' },
          { field: 'followUp1Status', header: 'Follow_Up_1_Status', allowed: DROPDOWNS.Follow_Up_Action_Status, defaultValue: 'Not due' },
          { field: 'followUp2Status', header: 'Follow_Up_2_Status', allowed: DROPDOWNS.Follow_Up_Action_Status, defaultValue: 'Not due' },
          { field: 'followUpStatus', header: 'Follow_Up_Status', allowed: DROPDOWNS.Follow_Up_Status, defaultValue: 'Not started' },
          { field: 'outcome', header: 'Outcome', allowed: DROPDOWNS.Outcome, defaultValue: 'Pending' },
        ];

        for (const check of enumChecks) {
          const val = rawValues[check.field] ?? null;
          const res = normalizeEnumMatch(val, check.allowed, check.header);
          if (!res.valid) {
            rowErrors.push(
              `${check.header}: Invalid value "${val}". Allowed: ${check.allowed.join(', ')}`
            );
          } else {
            rawValues[check.field] = res.value ?? check.defaultValue ?? null;
          }
        }

        // Validate Category_Code if provided, otherwise auto-categorize
        const rawCat = rawValues.categoryCode;
        if (rawCat) {
          const catMatch = normalizeEnumMatch(rawCat, DROPDOWNS.Category_Code);
          if (!catMatch.valid) {
            rowErrors.push(
              `Category_Code: Invalid code "${rawCat}". Allowed: ${DROPDOWNS.Category_Code.join(', ')}`
            );
          } else {
            rawValues.categoryCode = catMatch.value;
          }
        }

        if (rowErrors.length > 0) {
          invalidRows.push({
            sheet: 'Companies_Import',
            rowNumber,
            identifier: companyName || rawValues.recordId || `Row ${rowNumber}`,
            errors: rowErrors,
          });
          continue;
        }

        const categorization = categorizeCompany({
          categoryCode: rawValues.categoryCode,
          country: rawValues.country,
          employeeBand: rawValues.employeeBand,
        });

        // Compute initial follow-up schedule consistently
        const fuComputed = computeFollowUpState({
          outreachStatus: rawValues.outreachStatus || 'Not contacted',
          firstContactDate: rawValues.firstContactDate ?? null,
          followUp1Due: rawValues.followUp1Due ?? null,
          followUp1Status: rawValues.followUp1Status || 'Not due',
          followUp2Due: rawValues.followUp2Due ?? null,
          followUp2Status: rawValues.followUp2Status || 'Not due',
          nextFollowUpDate: rawValues.nextFollowUpDate ?? null,
          followUpStatus: rawValues.followUpStatus || 'Not started',
          outcome: rawValues.outcome || 'Pending',
          today,
        });

        const normName = normalizeCompanyName(companyName);
        const normCountry = normalizeCountry(rawValues.country) || null;
        const incomingRecordId = rawValues.recordId?.trim() || null;

        // Check within-sheet duplicate first
        if (incomingRecordId && seenBatchRecordIds.has(incomingRecordId.toLowerCase())) {
          invalidRows.push({
            sheet: 'Companies_Import',
            rowNumber,
            identifier: companyName,
            errors: [`Duplicate Record_ID "${incomingRecordId}" inside the same file (first seen at row ${seenBatchRecordIds.get(incomingRecordId.toLowerCase())}).`],
          });
          continue;
        }
        if (normalizedDomain && seenBatchDomains.has(normalizedDomain)) {
          invalidRows.push({
            sheet: 'Companies_Import',
            rowNumber,
            identifier: companyName,
            errors: [`Duplicate official domain "${normalizedDomain}" inside the same file (first seen at row ${seenBatchDomains.get(normalizedDomain)}).`],
          });
          continue;
        }
        if (normName && normCountry && seenBatchNameCountry.has(`${normName}::${normCountry}`)) {
          invalidRows.push({
            sheet: 'Companies_Import',
            rowNumber,
            identifier: companyName,
            errors: [`Duplicate Company_Name + Country "${companyName} (${rawValues.country})" inside the same file (first seen at row ${seenBatchNameCountry.get(`${normName}::${normCountry}`)}).`],
          });
          continue;
        }
        if (normName && !normCountry && !normalizedDomain && seenBatchNamesNoCountry.has(normName)) {
          invalidRows.push({
            sheet: 'Companies_Import',
            rowNumber,
            identifier: companyName,
            errors: [`Duplicate Company_Name "${companyName}" inside the same file with no Country or Website_URL (first seen at row ${seenBatchNamesNoCountry.get(normName)}).`],
          });
          continue;
        }

        if (incomingRecordId) seenBatchRecordIds.set(incomingRecordId.toLowerCase(), rowNumber);
        if (normalizedDomain) seenBatchDomains.set(normalizedDomain, rowNumber);
        if (normName && normCountry) seenBatchNameCountry.set(`${normName}::${normCountry}`, rowNumber);
        if (normName && !normCountry && !normalizedDomain) seenBatchNamesNoCountry.set(normName, rowNumber);

        const dataObj: ParsedCompanyRow['data'] = {
          recordId: incomingRecordId,
          dateAdded: rawValues.dateAdded ?? today,
          companyName,
          websiteUrl: rawValues.websiteUrl ?? null,
          careersUrl: rawValues.careersUrl ?? null,
          companyLinkedInUrl: rawValues.companyLinkedInUrl ?? null,
          categoryCode: categorization.categoryCode,
          country: rawValues.country ?? null,
          cityOrRegion: rawValues.cityOrRegion ?? null,
          employeeBand: rawValues.employeeBand ?? null,
          employeeCountEstimate: rawValues.employeeCountEstimate ?? null,
          headcountSourceUrl: rawValues.headcountSourceUrl ?? null,
          industry: rawValues.industry ?? null,
          productOrServiceDesc: rawValues.productOrServiceDesc ?? null,
          relevantTeamsOrRoles: rawValues.relevantTeamsOrRoles ?? null,
          techStackOrTools: rawValues.techStackOrTools ?? null,
          whyCompanyFitsProfile: rawValues.whyCompanyFitsProfile ?? null,
          internshipStatus: rawValues.internshipStatus || 'Not checked',
          internshipRoleTitle: rawValues.internshipRoleTitle ?? null,
          jobUrl: rawValues.jobUrl ?? null,
          jobLocation: rawValues.jobLocation ?? null,
          workMode: rawValues.workMode ?? null,
          indiaApplicantEligibility: rawValues.indiaApplicantEligibility ?? null,
          jobPostedDate: rawValues.jobPostedDate ?? null,
          applicationDeadline: rawValues.applicationDeadline ?? null,
          openingLastVerifiedDate: rawValues.openingLastVerifiedDate ?? null,
          openingSourceUrl: rawValues.openingSourceUrl ?? null,
          contactName: rawValues.contactName ?? null,
          contactTitle: rawValues.contactTitle ?? null,
          contactLinkedInUrl: rawValues.contactLinkedInUrl ?? null,
          publicProfessionalEmail: rawValues.publicProfessionalEmail ?? null,
          emailVerificationStatus: rawValues.emailVerificationStatus ?? null,
          recommendedContactRole: rawValues.recommendedContactRole ?? null,
          recommendedContactChannel: rawValues.recommendedContactChannel ?? null,
          priority: rawValues.priority || 'Medium',
          outreachStatus: rawValues.outreachStatus || 'Not contacted',
          firstContactDate: fuComputed.firstContactDate,
          followUp1Due: fuComputed.followUp1Due,
          followUp1Status: fuComputed.followUp1Status,
          followUp2Due: fuComputed.followUp2Due,
          followUp2Status: fuComputed.followUp2Status,
          nextFollowUpDate: fuComputed.nextFollowUpDate,
          followUpStatus: fuComputed.followUpStatus,
          outcome: rawValues.outcome || 'Pending',
          lastUpdatedDate: rawValues.lastUpdatedDate ?? today,
          researchSourceUrl1: rawValues.researchSourceUrl1 ?? null,
          researchSourceUrl2: rawValues.researchSourceUrl2 ?? null,
          researchNotes: rawValues.researchNotes ?? null,
          ownerNotes: rawValues.ownerNotes ?? null,
          normalizedDomain,
          normalizedWebsiteUrl,
          normalizedName: normName,
          normalizedCountry: normCountry,
          classificationReason: categorization.reason,
          urlWarnings,
        };

        // Check duplicate against existing DB records
        let matchedExisting: Company | undefined;
        let matchType: DuplicateMatchPreview['matchType'] | null = null;
        let matchConfidence: DuplicateMatchPreview['matchConfidence'] = 'exact';
        let matchReason = '';

        if (incomingRecordId && byRecordId.has(incomingRecordId.toLowerCase())) {
          matchedExisting = byRecordId.get(incomingRecordId.toLowerCase());
          matchType = 'record_id';
          matchConfidence = 'exact';
          matchReason = `Matched existing Record_ID "${incomingRecordId}"`;
        } else if (normalizedDomain && byDomain.has(normalizedDomain)) {
          matchedExisting = byDomain.get(normalizedDomain);
          matchType = 'domain';
          matchConfidence = 'exact';
          matchReason = `Matched normalized official website domain "${normalizedDomain}"`;
        } else if (normName && normCountry && byNameCountry.has(`${normName}::${normCountry}`)) {
          matchedExisting = byNameCountry.get(`${normName}::${normCountry}`);
          matchType = 'name_country';
          matchConfidence = 'exact';
          matchReason = `Matched normalized Company_Name + Country ("${companyName}" / "${rawValues.country}")`;
        } else if (normName && byNameOnly.has(normName)) {
          const candidates = byNameOnly.get(normName) ?? [];
          if (candidates.length > 0) {
            matchedExisting = candidates[0];
            matchType = 'probable_name';
            matchConfidence = 'probable';
            matchReason = `Probable match on normalized name "${companyName}" (existing country: "${matchedExisting.country || 'unknown'}", incoming: "${rawValues.country || 'unknown'}"). Review before merging distinct subsidiaries.`;
          }
        }

        if (matchedExisting && matchType) {
          let manuallyEditedSet = new Set<string>();
          try {
            manuallyEditedSet = new Set(JSON.parse(matchedExisting.manuallyEditedFields || '[]'));
          } catch {
            manuallyEditedSet = new Set();
          }

          const diffs: FieldDiff[] = [];
          for (const header of COMPANIES_IMPORT_HEADERS) {
            const dbField = EXCEL_TO_DB_COMPANY_FIELD[header];
            if (dbField === 'recordId' && !incomingRecordId) continue;
            const existingVal = (matchedExisting[dbField] as string | null) ?? null;
            const incomingVal = dataObj[dbField] ?? null;

            if ((existingVal ?? '') !== (incomingVal ?? '')) {
              diffs.push({
                field: dbField,
                header,
                existingValue: existingVal,
                incomingValue: incomingVal,
                isManuallyEdited: manuallyEditedSet.has(dbField),
                isOutreachProtected: OUTREACH_HISTORY_PROTECTED_FIELDS.includes(dbField),
              });
            }
          }

          const recommendedAction: DuplicateMatchPreview['recommendedAction'] =
            matchConfidence === 'probable'
              ? 'create_new'
              : diffs.length === 0
              ? 'skip'
              : 'update_preserve_manual';

          duplicates.push({
            rowNumber,
            incoming: dataObj,
            existingCompanyId: matchedExisting.id,
            existingRecordId: matchedExisting.recordId,
            existingCompanyName: matchedExisting.companyName,
            matchType,
            matchConfidence,
            matchReason,
            diffs,
            recommendedAction,
          });
        } else {
          validNewCompanies.push({
            rowNumber,
            data: dataObj,
            warnings: rowWarnings,
          });
        }
      }
    }
  }

  // Parse Follow_Up_Log sheet
  if (activitiesSheet && workbook.Sheets[activitiesSheet]) {
    const ws = workbook.Sheets[activitiesSheet];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: null,
      raw: true,
    });

    if (matrix.length > 0) {
      const headerRow = matrix[0] ?? [];
      const canonicalMap = new Map<string, (typeof FOLLOW_UP_LOG_HEADERS)[number]>();
      for (const h of FOLLOW_UP_LOG_HEADERS) {
        canonicalMap.set(normalizeHeaderKey(h), h);
      }

      const colMap = new Map<number, (typeof FOLLOW_UP_LOG_HEADERS)[number]>();
      headerRow.forEach((cell, idx) => {
        const matched = canonicalMap.get(normalizeHeaderKey(cell));
        if (matched) colMap.set(idx, matched);
      });

      const knownRecordIds = new Set(
        [
          ...options.existingCompanies.map((c) => c.recordId.toLowerCase()),
          ...validNewCompanies
            .map((c) => c.data.recordId?.toLowerCase())
            .filter((x): x is string => Boolean(x)),
        ]
      );
      const knownCompanyNames = new Set(
        [
          ...options.existingCompanies.map((c) => c.normalizedName),
          ...validNewCompanies.map((c) => c.data.normalizedName),
        ]
      );

      for (let r = 1; r < matrix.length; r++) {
        const rawRow = matrix[r] ?? [];
        const hasAnyValue = rawRow.some(
          (cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''
        );
        if (!hasAnyValue) continue;

        totalActivityRows++;
        const rowNumber = r + 1;
        const rowErrors: string[] = [];
        const record: Record<string, string | null> = {};

        for (const [colIdx, header] of colMap.entries()) {
          if (header === 'Activity_Date' || header === 'Next_Follow_Up_Date') {
            const dt = parseDateInput(rawRow[colIdx]);
            if (!dt.valid) {
              rowErrors.push(`${header}: ${dt.error}`);
              record[header] = null;
            } else {
              record[header] = dt.value;
            }
          } else {
            record[header] = cellToString(rawRow[colIdx]);
          }
        }

        const companyName = record.Company_Name ?? '';
        const recordId = record.Record_ID ?? null;
        if (!companyName && !recordId) {
          rowErrors.push('Either Record_ID or Company_Name is required.');
        }

        const activityTypeCheck = normalizeEnumMatch(
          record.Activity_Type ?? null,
          DROPDOWNS.Activity_Type
        );
        if (!record.Activity_Type) {
          rowErrors.push('Activity_Type is required.');
        } else if (!activityTypeCheck.valid) {
          rowErrors.push(`Activity_Type: Invalid "${record.Activity_Type}"`);
        }

        const channelCheck = normalizeEnumMatch(record.Channel ?? null, DROPDOWNS.Channel);
        if (!channelCheck.valid) {
          rowErrors.push(`Channel: Invalid "${record.Channel}"`);
        }

        const replyCheck = normalizeEnumMatch(record.Reply_Status ?? null, DROPDOWNS.Reply_Status);
        if (!replyCheck.valid) {
          rowErrors.push(`Reply_Status: Invalid "${record.Reply_Status}"`);
        }

        const outcomeCheck = normalizeEnumMatch(record.Outcome ?? null, DROPDOWNS.Outcome);
        if (!outcomeCheck.valid) {
          rowErrors.push(`Outcome: Invalid "${record.Outcome}"`);
        }

        if (record.Proof_or_Thread_URL) {
          const urlRes = validateAndNormalizeUrl(record.Proof_or_Thread_URL);
          if (!urlRes.valid) {
            rowErrors.push(`Proof_or_Thread_URL: ${urlRes.error}`);
          }
        }

        const canLink =
          (recordId && knownRecordIds.has(recordId.toLowerCase())) ||
          (companyName && knownCompanyNames.has(normalizeCompanyName(companyName)));

        if (!canLink && rowErrors.length === 0) {
          rowErrors.push(
            `No matching company found for Record_ID="${recordId || ''}" / Company_Name="${companyName}".`
          );
        }

        if (rowErrors.length > 0) {
          invalidRows.push({
            sheet: 'Follow_Up_Log',
            rowNumber,
            identifier: companyName || recordId || `Activity Row ${rowNumber}`,
            errors: rowErrors,
          });
          continue;
        }

        const activityId =
          record.Activity_ID ||
          `ACT-${recordId || normalizeCompanyName(companyName)}-${record.Activity_Date || 'nodate'}-${rowNumber}`;

        const isDuplicateActivity = options.existingActivityIds.has(activityId);
        if (isDuplicateActivity) duplicateActivityCount++;

        validActivities.push({
          rowNumber,
          activityId,
          recordId,
          companyName,
          activityDate: record.Activity_Date ?? today,
          activityType: activityTypeCheck.value || 'Other',
          channel: channelCheck.value,
          contactName: record.Contact_Name ?? null,
          contactRole: record.Contact_Role ?? null,
          contactDetail: record.Contact_Detail ?? null,
          subjectOrMessageRef: record.Subject_or_Message_Reference ?? null,
          activitySummary: record.Activity_Summary ?? null,
          replyStatus: replyCheck.value,
          nextAction: record.Next_Action ?? null,
          nextFollowUpDate: record.Next_Follow_Up_Date ?? null,
          outcome: outcomeCheck.value,
          proofOrThreadUrl: record.Proof_or_Thread_URL ?? null,
          notes: record.Notes ?? null,
          isDuplicateActivity,
        });
      }
    }
  }

  return {
    sheetNames: inspection.sheetNames,
    companiesSheet,
    activitiesSheet,
    detectedCompanyHeaders,
    missingCompanyHeaders,
    totalCompanyRows,
    blankRowsIgnored,
    validNewCompanies,
    duplicates,
    invalidRows,
    totalActivityRows,
    validActivities,
    duplicateActivityCount,
    fieldsToImport: Array.from(fieldsUsedSet),
  };
}
