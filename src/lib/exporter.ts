import * as XLSX from 'xlsx';
import type { Company, FollowUpActivity, JobOpening } from '@prisma/client';
import {
  CATEGORY_DEFINITIONS,
  COMPANIES_IMPORT_HEADERS,
  DROPDOWNS,
  FOLLOW_UP_LOG_HEADERS,
} from './constants';
import { EXCEL_TO_DB_COMPANY_FIELD } from './companyFields';

export function buildExportWorkbook(
  companies: Company[],
  activities: FollowUpActivity[],
  jobOpenings: JobOpening[] = []
): Buffer {
  const wb = XLSX.utils.book_new();

  // 1. Companies_Import
  const companyRows = companies.map((c) => {
    const row: Record<string, string> = {};
    for (const header of COMPANIES_IMPORT_HEADERS) {
      const dbField = EXCEL_TO_DB_COMPANY_FIELD[header];
      const val = c[dbField];
      row[header] = val === null || val === undefined ? '' : String(val);
    }
    return row;
  });
  const wsCompanies = XLSX.utils.json_to_sheet(companyRows, {
    header: [...COMPANIES_IMPORT_HEADERS],
  });
  XLSX.utils.book_append_sheet(wb, wsCompanies, 'Companies_Import');

  // 2. Follow_Up_Log
  const activityRows = activities.map((a) => ({
    Activity_ID: a.activityId,
    Record_ID: a.recordId ?? '',
    Company_Name: a.companyName,
    Activity_Date: a.activityDate ?? '',
    Activity_Type: a.activityType,
    Channel: a.channel ?? '',
    Contact_Name: a.contactName ?? '',
    Contact_Role: a.contactRole ?? '',
    Contact_Detail: a.contactDetail ?? '',
    Subject_or_Message_Reference: a.subjectOrMessageRef ?? '',
    Activity_Summary: a.activitySummary ?? '',
    Reply_Status: a.replyStatus ?? '',
    Next_Action: a.nextAction ?? '',
    Next_Follow_Up_Date: a.nextFollowUpDate ?? '',
    Outcome: a.outcome ?? '',
    Proof_or_Thread_URL: a.proofOrThreadUrl ?? '',
    Notes: a.notes ?? '',
  }));
  const wsActivities = XLSX.utils.json_to_sheet(activityRows, {
    header: [...FOLLOW_UP_LOG_HEADERS],
  });
  XLSX.utils.book_append_sheet(wb, wsActivities, 'Follow_Up_Log');

  // 3. Category_Guide
  const catRows = CATEGORY_DEFINITIONS.filter((c) => c.code !== 'REVIEW_REQUIRED').map((c) => ({
    Category_Code: c.code,
    Category_Name: c.name,
    Geography: c.geography,
    Typical_Employee_Band: c.typicalEmployeeBand,
    Examples_for_Classification: c.examples,
    Notes: c.notes,
  }));
  const wsCats = XLSX.utils.json_to_sheet(catRows);
  XLSX.utils.book_append_sheet(wb, wsCats, 'Category_Guide');

  // 4. Dropdown_Lists
  const dropdownKeys = Object.keys(DROPDOWNS) as Array<keyof typeof DROPDOWNS>;
  const maxLen = Math.max(...dropdownKeys.map((k) => DROPDOWNS[k].length));
  const dropdownRows: Record<string, string>[] = [];
  for (let i = 0; i < maxLen; i++) {
    const row: Record<string, string> = {};
    for (const k of dropdownKeys) {
      row[k] = DROPDOWNS[k][i] ?? '';
    }
    dropdownRows.push(row);
  }
  const wsDropdowns = XLSX.utils.json_to_sheet(dropdownRows, {
    header: dropdownKeys,
  });
  XLSX.utils.book_append_sheet(wb, wsDropdowns, 'Dropdown_Lists');

  // 5. Job_Openings (preserves multi-role tracking in backups)
  const companyMetaById = new Map(
    companies.map((c) => [c.id, { recordId: c.recordId, companyName: c.companyName }])
  );
  const jobHeaders = [
    'Record_ID',
    'Company_Name',
    'Role_Title',
    'Job_URL',
    'Job_Location',
    'Work_Mode',
    'India_Applicant_Eligibility',
    'Internship_Status',
    'Application_Deadline',
    'Application_Status',
    'Resume_Version',
    'Pitch_Angle',
    'Is_Primary',
    'Notes',
  ];
  const jobRows = jobOpenings.map((j) => {
    const meta = companyMetaById.get(j.companyId);
    return {
      Record_ID: meta?.recordId ?? '',
      Company_Name: meta?.companyName ?? '',
      Role_Title: j.roleTitle,
      Job_URL: j.jobUrl ?? '',
      Job_Location: j.jobLocation ?? '',
      Work_Mode: j.workMode ?? '',
      India_Applicant_Eligibility: j.indiaApplicantEligibility ?? '',
      Internship_Status: j.internshipStatus ?? '',
      Application_Deadline: j.applicationDeadline ?? '',
      Application_Status: j.applicationStatus ?? '',
      Resume_Version: j.resumeVersion ?? '',
      Pitch_Angle: j.pitchAngle ?? '',
      Is_Primary: j.isPrimary ? 'TRUE' : 'FALSE',
      Notes: j.notes ?? '',
    };
  });
  const wsJobs = XLSX.utils.json_to_sheet(jobRows, { header: jobHeaders });
  XLSX.utils.book_append_sheet(wb, wsJobs, 'Job_Openings');

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

function escapeCsvCell(value: string | null | undefined): string {
  const s = value ?? '';
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCompaniesCsv(companies: Company[]): string {
  const lines: string[] = [];
  lines.push(COMPANIES_IMPORT_HEADERS.join(','));
  for (const c of companies) {
    const cells = COMPANIES_IMPORT_HEADERS.map((header) => {
      const dbField = EXCEL_TO_DB_COMPANY_FIELD[header];
      return escapeCsvCell(c[dbField] as string | null);
    });
    lines.push(cells.join(','));
  }
  return lines.join('\r\n');
}

