import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';
import { buildImportPreview } from '../importer';
import { categorizeCompany } from '../categorize';
import { computeFollowUpState } from '../followup';
import { validateAndNormalizeUrl, normalizeCompanyName } from '../url';
import { buildExportWorkbook } from '../exporter';
import {
  createSessionToken,
  verifyPasswordMatch,
  verifySessionToken,
} from '../auth';
import { buildClaudeContextBrief } from '../claudeBrief';
import { buildIcsCalendar } from '../ics';
import { classifyHttpStatus, isBlockedPrivateHost } from '../linkHealth';
import { buildChatGptResearchPrompt } from '../chatgptPrompt';
import {
  MASTER_PROSPECTING_PROMPT,
  buildMasterProspectingPrompt,
} from '../masterPrompt';
import { COMPANIES_IMPORT_HEADERS } from '../constants';
import type { CompanyRecord, JobOpeningRecord } from '@/types/crm';
import type { JobOpening } from '@prisma/client';
import type { Company } from '@prisma/client';

function makeWorkbookBuffer(
  companyRows: Array<Record<string, unknown>>,
  activityRows: Array<Record<string, unknown>> = []
): Buffer {
  const wb = XLSX.utils.book_new();
  const wsComp = XLSX.utils.json_to_sheet(companyRows, {
    header: [...COMPANIES_IMPORT_HEADERS],
  });
  XLSX.utils.book_append_sheet(wb, wsComp, 'Companies_Import');
  const wsAct = XLSX.utils.json_to_sheet(activityRows);
  XLSX.utils.book_append_sheet(wb, wsAct, 'Follow_Up_Log');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

describe('Internship CRM Domain & Importer', () => {
  it('Test 1 & 2: parses canonical template workbook and ignores all blank template rows', () => {
    const templatePath = path.resolve(
      process.cwd(),
      'Internship_CRM_Antigravity_Import_Template.xlsx'
    );
    const buf = fs.readFileSync(templatePath);
    const preview = buildImportPreview(buf, {
      existingCompanies: [],
      existingActivityIds: new Set(),
    });

    expect(preview.companiesSheet).toBe('Companies_Import');
    expect(preview.activitiesSheet).toBe('Follow_Up_Log');
    expect(preview.detectedCompanyHeaders.length).toBe(49);
    expect(preview.missingCompanyHeaders.length).toBe(0);
    expect(preview.totalCompanyRows).toBe(0);
    expect(preview.blankRowsIgnored).toBe(500);
    expect(preview.invalidRows.length).toBe(0);
  });

  it('Test 3 & 4: categorizes explicit codes, infers unambiguous Country+Band, and sends incomplete/ambiguous rows to REVIEW_REQUIRED without guessing headcount', () => {
    expect(
      categorizeCompany({ categoryCode: 'C3_IND_MID', country: 'India', employeeBand: '100-499' })
        .categoryCode
    ).toBe('C3_IND_MID');

    expect(
      categorizeCompany({ categoryCode: '', country: 'India', employeeBand: '10–49' })
        .categoryCode
    ).toBe('C5_IND_EARLY');

    expect(
      categorizeCompany({ categoryCode: '', country: 'United States', employeeBand: '50-4,999' })
        .categoryCode
    ).toBe('C6_INT_SCALE');

    expect(
      categorizeCompany({ categoryCode: '', country: 'Germany', employeeBand: '1-9' })
        .categoryCode
    ).toBe('C7_INT_EARLY');

    // Missing employee band must NOT guess from domain/company
    const missingBand = categorizeCompany({
      categoryCode: '',
      country: 'India',
      employeeBand: '',
    });
    expect(missingBand.categoryCode).toBe('REVIEW_REQUIRED');
    expect(missingBand.reason).toContain('Never guessing headcount');

    // Ambiguous India + 5,000+ -> REVIEW_REQUIRED
    const ambiguous = categorizeCompany({
      categoryCode: '',
      country: 'India',
      employeeBand: '5,000+',
    });
    expect(ambiguous.categoryCode).toBe('REVIEW_REQUIRED');
  });

  it('Test 5 & 6: normalizes official URLs, rejects LinkedIn as primary domain identity, and detects duplicates accurately', () => {
    const norm = validateAndNormalizeUrl('https://WWW.Example.com/?utm_source=chatgpt&ref=1');
    expect(norm.valid).toBe(true);
    expect(norm.normalizedDomain).toBe('example.com');
    expect(norm.normalizedUrl).toBe('https://example.com');
    expect(norm.isNonOfficialIdentityDomain).toBe(false);

    const li = validateAndNormalizeUrl('https://www.linkedin.com/company/acme');
    expect(li.valid).toBe(true);
    expect(li.isNonOfficialIdentityDomain).toBe(true);

    const bad = validateAndNormalizeUrl('ftp://invalid.com');
    expect(bad.valid).toBe(false);

    const existingCompany = {
      id: 'c1',
      recordId: 'CMP-001',
      companyName: 'Hasura',
      websiteUrl: 'https://hasura.io',
      normalizedDomain: 'hasura.io',
      normalizedWebsiteUrl: 'https://hasura.io',
      normalizedName: normalizeCompanyName('Hasura'),
      normalizedCountry: 'india',
      country: 'India',
      categoryCode: 'C3_IND_MID',
      manuallyEditedFields: JSON.stringify(['ownerNotes']),
      ownerNotes: 'Manually researched CTO',
      outreachStatus: 'Email sent',
    } as unknown as Company;

    const batchBuf = makeWorkbookBuffer([
      {
        ' Company_Name ': 'Hasura Technologies',
        'website_url ': 'https://www.hasura.io/?utm_source=test',
        Country: 'India',
        Employee_Band: '100-499',
        Owner_Notes: 'From sheet',
      },
      {
        Company_Name: 'Bad Url Corp',
        Website_URL: 'not-a-url',
      },
    ]);

    const preview = buildImportPreview(batchBuf, {
      existingCompanies: [existingCompany],
      existingActivityIds: new Set(),
    });

    expect(preview.duplicates.length).toBe(1);
    expect(preview.duplicates[0].matchType).toBe('domain');
    expect(
      preview.duplicates[0].diffs.some(
        (d) => d.field === 'ownerNotes' && d.isManuallyEdited
      )
    ).toBe(true);
    expect(preview.invalidRows.length).toBe(1);
    expect(preview.invalidRows[0].identifier).toBe('Bad Url Corp');
  });

  it('Test 7, 8, 9, 10: computes +7/+14 follow-up dates, stops on reply, updates due/overdue, and suggests move-on after FU2+7d', () => {
    // +7 and +14 defaults
    const s1 = computeFollowUpState({
      outreachStatus: 'Email sent',
      firstContactDate: '2026-12-01',
      followUp1Due: null,
      followUp1Status: 'Not due',
      followUp2Due: null,
      followUp2Status: 'Not due',
      nextFollowUpDate: null,
      followUpStatus: 'Not started',
      outcome: 'Pending',
      today: '2026-12-08',
    });
    expect(s1.followUp1Due).toBe('2026-12-08');
    expect(s1.followUp2Due).toBe('2026-12-15');
    expect(s1.followUp1Status).toBe('Due');
    expect(s1.isDueToday).toBe(true);
    expect(s1.isOverdue).toBe(false);

    // Overdue check
    const sOverdue = computeFollowUpState({
      ...s1,
      outreachStatus: 'Email sent',
      outcome: 'Pending',
      today: '2026-12-10',
    });
    expect(sOverdue.isOverdue).toBe(true);
    expect(sOverdue.daysOverdue).toBe(2);

    // FU1 sent keeps FU2 scheduled
    const sFu1Sent = computeFollowUpState({
      ...s1,
      outreachStatus: 'Email sent',
      outcome: 'Pending',
      followUp1Status: 'Sent',
      today: '2026-12-10',
    });
    expect(sFu1Sent.followUp2Due).toBe('2026-12-15');
    expect(sFu1Sent.nextFollowUpDate).toBe('2026-12-15');
    expect(sFu1Sent.followUpStatus).toBe('Follow-up 1 sent');

    // Reply stops reminders
    const sReply = computeFollowUpState({
      ...sFu1Sent,
      outreachStatus: 'Replied',
      outcome: 'Pending',
      today: '2026-12-12',
    });
    expect(sReply.followUpStatus).toBe('Reply received - stop');
    expect(sReply.followUp2Status).toBe('Cancelled');
    expect(sReply.nextFollowUpDate).toBeNull();

    // FU2 sent + 7 days -> moveOnSuggested without auto-closing
    const sFu2Wait = computeFollowUpState({
      outreachStatus: 'Email sent',
      firstContactDate: '2026-11-10',
      followUp1Due: '2026-11-17',
      followUp1Status: 'Sent',
      followUp2Due: '2026-11-24',
      followUp2Status: 'Sent',
      followUp2SentDate: '2026-11-24',
      nextFollowUpDate: null,
      followUpStatus: 'Follow-up 2 sent',
      outcome: 'Pending',
      today: '2026-12-01',
    });
    expect(sFu2Wait.moveOnEligibleDate).toBe('2026-12-01');
    expect(sFu2Wait.moveOnSuggested).toBe(true);
    expect(sFu2Wait.followUpStatus).toBe('Follow-up 2 sent');
  });

  it('Test 11: exported workbook re-imports cleanly with zero new duplicates', () => {
    const c = {
      id: 'db-1',
      recordId: 'CMP-900',
      dateAdded: '2026-12-01',
      companyName: 'Browserbase',
      websiteUrl: 'https://browserbase.com',
      careersUrl: 'https://browserbase.com/careers',
      companyLinkedInUrl: null,
      categoryCode: 'C7_INT_EARLY',
      country: 'United States',
      cityOrRegion: 'San Francisco',
      employeeBand: '10-49',
      employeeCountEstimate: '25',
      headcountSourceUrl: null,
      industry: 'Developer Tools',
      productOrServiceDesc: 'Headless browser infra',
      relevantTeamsOrRoles: 'Platform',
      techStackOrTools: 'TypeScript, Go',
      whyCompanyFitsProfile: 'Strong infra engineering',
      internshipStatus: 'No internship opening found',
      internshipRoleTitle: null,
      jobUrl: null,
      jobLocation: null,
      workMode: 'Remote',
      indiaApplicantEligibility: 'Unclear',
      jobPostedDate: null,
      applicationDeadline: null,
      openingLastVerifiedDate: '2026-12-01',
      openingSourceUrl: null,
      contactName: null,
      contactTitle: null,
      contactLinkedInUrl: null,
      publicProfessionalEmail: null,
      emailVerificationStatus: 'Not publicly available',
      recommendedContactRole: 'CTO',
      recommendedContactChannel: 'LinkedIn',
      priority: 'High',
      outreachStatus: 'Not contacted',
      firstContactDate: null,
      followUp1Due: null,
      followUp1Status: 'Not due',
      followUp2Due: null,
      followUp2Status: 'Not due',
      nextFollowUpDate: null,
      followUpStatus: 'Not started',
      outcome: 'Pending',
      lastUpdatedDate: '2026-12-01',
      researchSourceUrl1: null,
      researchSourceUrl2: null,
      researchNotes: null,
      ownerNotes: null,
      normalizedDomain: 'browserbase.com',
      normalizedWebsiteUrl: 'https://browserbase.com',
      normalizedName: 'browserbase',
      normalizedCountry: 'united states',
      classificationReason: null,
      manuallyEditedFields: '[]',
      urlWarningsJson: '[]',
      moveOnSuggested: false,
      importBatchId: null,
      importedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as Company;

    const exportedBuf = buildExportWorkbook([c], []);
    const reimportPreview = buildImportPreview(exportedBuf, {
      existingCompanies: [c],
      existingActivityIds: new Set(),
    });

    expect(reimportPreview.validNewCompanies.length).toBe(0);
    expect(reimportPreview.invalidRows.length).toBe(0);
    expect(reimportPreview.duplicates.length).toBe(1);
    expect(reimportPreview.duplicates[0].matchType).toBe('record_id');
    expect(reimportPreview.duplicates[0].recommendedAction).toBe('skip');
  });

  it('Auth: signs, verifies, and rejects invalid or expired session tokens and mismatched passcodes', async () => {
    const secret = 'super-secret-passcode';
    expect(await verifyPasswordMatch('super-secret-passcode', secret)).toBe(true);
    expect(await verifyPasswordMatch('wrong-passcode', secret)).toBe(false);

    const token = await createSessionToken(secret, 3600);
    expect(await verifySessionToken(token, secret)).toBe(true);
    expect(await verifySessionToken(token, 'other-secret')).toBe(false);
    expect(await verifySessionToken(`${token}0`, secret)).toBe(false);

    const expiredToken = await createSessionToken(secret, -10);
    expect(await verifySessionToken(expiredToken, secret)).toBe(false);
  });

  it('Phase 2 helpers: Claude brief, .ics calendar, link health classification, and ChatGPT prompt', () => {
    const comp = {
      id: 'c-1',
      recordId: 'CMP-100',
      companyName: 'Langfuse',
      categoryCode: 'C7_INT_EARLY',
      country: 'Germany',
      cityOrRegion: 'Berlin',
      employeeBand: '10-49',
      employeeCountEstimate: '25',
      headcountSourceUrl: 'https://linkedin.com/company/langfuse',
      industry: 'LLM Observability',
      websiteUrl: 'https://langfuse.com',
      careersUrl: 'https://langfuse.com/careers',
      internshipStatus: 'Open',
      techStackOrTools: 'TypeScript, Next.js, Postgres',
      indiaApplicantEligibility: 'Eligible',
      contactName: null,
      publicProfessionalEmail: null,
      emailVerificationStatus: 'Not publicly available',
      recommendedContactChannel: 'LinkedIn',
    } as unknown as CompanyRecord;

    const job = {
      id: 'j-1',
      roleTitle: 'Software Engineering Intern',
      jobUrl: 'https://langfuse.com/careers/swe-intern',
      workMode: 'Remote',
      applicationDeadline: '2026-12-20',
      internshipStatus: 'Open',
    } as unknown as JobOpeningRecord;

    const brief = buildClaudeContextBrief(comp, job);
    expect(brief).toContain('Langfuse');
    expect(brief).toContain('Software Engineering Intern');
    expect(brief).toContain('Not verified (do not invent)');
    expect(brief).toContain('10–49 employees');

    const ics = buildIcsCalendar([
      {
        uid: 'ev-1@crm',
        date: '2026-12-15',
        summary: 'Follow-up 1: Langfuse',
        description: 'Check in manually',
        url: 'https://langfuse.com',
      },
    ]);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261215');
    expect(ics).toContain('SUMMARY:Follow-up 1: Langfuse');

    expect(classifyHttpStatus(200).status).toBe('ok');
    expect(classifyHttpStatus(301, 'https://example.com/new').status).toBe('redirect');
    expect(classifyHttpStatus(404).status).toBe('dead');
    expect(classifyHttpStatus(403).status).toBe('blocked');
    expect(classifyHttpStatus(503).status).toBe('unreachable');

    const prompt = buildChatGptResearchPrompt({
      today: '2026-12-08',
      quotas: [
        { code: 'C5_IND_EARLY', name: 'Indian early-stage startups', countToday: 2, target: 5, remaining: 3 },
        { code: 'C7_INT_EARLY', name: 'International early-stage startups', countToday: 5, target: 5, remaining: 0 },
      ],
      excludeCompanies: ['Langfuse (langfuse.com)'],
      targetRoles: 'Backend Intern',
    });
    expect(prompt).toContain('C5_IND_EARLY');
    expect(prompt).toContain('find **3** companies');
    expect(prompt).not.toContain('C7_INT_EARLY (International');
    expect(prompt).toContain('Langfuse (langfuse.com)');
  });

  it('Fixes #3, #4, #6 & SSRF: Job_Openings export sheet, local today override, same-file name-only duplicate, and private IP block', () => {
    // Same-file duplicate with no Country and no Website_URL
    const buf = makeWorkbookBuffer([
      { Company_Name: 'Nameless Country Co' },
      { Company_Name: 'Nameless Country Co' },
    ]);
    const prev = buildImportPreview(buf, {
      existingCompanies: [],
      existingActivityIds: new Set(),
      today: '2026-12-09',
    });
    expect(prev.validNewCompanies.length).toBe(1);
    expect(prev.validNewCompanies[0].data.dateAdded).toBe('2026-12-09');
    expect(prev.invalidRows.length).toBe(1);
    expect(prev.invalidRows[0].errors[0]).toContain('no Country or Website_URL');

    // Job_Openings sheet included in .xlsx export
    const comp = {
      id: 'c-exp',
      recordId: 'CMP-EXP',
      companyName: 'Acme AI',
    } as unknown as Company;
    const job = {
      id: 'j-exp',
      companyId: 'c-exp',
      roleTitle: 'AI Intern',
      jobUrl: 'https://acme.ai/jobs/ai-intern',
      jobLocation: 'Remote',
      workMode: 'Remote',
      indiaApplicantEligibility: 'Eligible',
      internshipStatus: 'Open',
      applicationDeadline: '2026-12-25',
      applicationStatus: 'Tailoring resume',
      resumeVersion: 'AI-v3',
      pitchAngle: 'Eval benchmark note',
      isPrimary: true,
      notes: 'Primary track',
    } as unknown as JobOpening;
    const xlsxBuf = buildExportWorkbook([comp], [], [job]);
    const wb = XLSX.read(xlsxBuf, { type: 'buffer' });
    expect(wb.SheetNames).toContain('Job_Openings');
    const jobRows = XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets['Job_Openings']);
    expect(jobRows.length).toBe(1);
    expect(jobRows[0].Role_Title).toBe('AI Intern');
    expect(jobRows[0].Resume_Version).toBe('AI-v3');

    // Private / loopback IP blocking
    expect(isBlockedPrivateHost('http://127.0.0.1:3000')).toBe(true);
    expect(isBlockedPrivateHost('http://169.254.169.254/latest/meta-data/')).toBe(true);
    expect(isBlockedPrivateHost('http://localhost/admin')).toBe(true);
    expect(isBlockedPrivateHost('https://10.0.0.1')).toBe(true);
    expect(isBlockedPrivateHost('https://langfuse.com')).toBe(false);
  });

  it('Normalizes common ChatGPT dropdown phrasings while rejecting unknown values', () => {
    const buf = makeWorkbookBuffer([
      {
        Company_Name: 'Amazon',
        Website_URL: 'https://www.amazon.com/',
        Category_Code: 'C1_GLOBAL_MNC',
        Internship_Status: 'Active relevant internship found',
        India_Applicant_Eligibility: 'Eligible for India locations listed',
      },
      {
        Company_Name: 'Qualcomm',
        Website_URL: 'https://www.qualcomm.com/',
        Category_Code: 'C1_GLOBAL_MNC',
        Internship_Status: 'No relevant internship opening found',
        India_Applicant_Eligibility: 'Eligible for India program (general criteria)',
      },
      {
        Company_Name: 'GFF AI',
        Website_URL: 'https://www.gffai.ai/',
        Category_Code: 'REVIEW_REQUIRED',
        Internship_Status: 'Hiring information unavailable',
        India_Applicant_Eligibility: 'India-based role',
      },
      {
        Company_Name: 'Procol',
        Website_URL: 'https://www.procol.ai/',
        Category_Code: 'REVIEW_REQUIRED',
        Internship_Status: 'Company has other jobs but no relevant internship',
        India_Applicant_Eligibility: 'Not applicable',
      },
      {
        Company_Name: 'Bad Enum Co',
        Internship_Status: 'Completely random nonsense',
      },
    ]);

    const prev = buildImportPreview(buf, {
      existingCompanies: [],
      existingActivityIds: new Set(),
    });

    expect(prev.validNewCompanies.length).toBe(4);
    expect(prev.validNewCompanies[0].data.internshipStatus).toBe('Open');
    expect(prev.validNewCompanies[0].data.indiaApplicantEligibility).toBe('Eligible');
    expect(prev.validNewCompanies[1].data.internshipStatus).toBe('No internship opening found');
    expect(prev.validNewCompanies[1].data.indiaApplicantEligibility).toBe('Eligible');
    expect(prev.validNewCompanies[2].data.internshipStatus).toBe('Unclear / needs verification');
    expect(prev.validNewCompanies[2].data.indiaApplicantEligibility).toBe('Eligible');
    expect(prev.validNewCompanies[3].data.internshipStatus).toBe('No relevant role');

    expect(prev.invalidRows.length).toBe(1);
    expect(prev.invalidRows[0].identifier).toBe('Bad Enum Co');
  });

  it('Master Prospecting Prompt includes all sections and appends optional company list', () => {
    expect(MASTER_PROSPECTING_PROMPT).toContain('MASTER PROMPT: Company Intelligence & Internship Outreach Prospecting');
    expect(MASTER_PROSPECTING_PROMPT).toContain('Galgotias University');
    expect(MASTER_PROSPECTING_PROMPT).toContain('## 10. RESEARCH QUALITY RULES');

    expect(buildMasterProspectingPrompt('')).toBe(MASTER_PROSPECTING_PROMPT);
    const withCompanies = buildMasterProspectingPrompt('Supabase, Nected');
    expect(withCompanies).toContain('## PROVIDED COMPANY LIST\nSupabase, Nected');
  });
});

