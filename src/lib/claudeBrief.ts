import { CATEGORY_DEFINITIONS } from './constants';
import { getContactStrategyGuidance } from './contactStrategy';
import type { CompanyRecord, JobOpeningRecord } from '@/types/crm';

export function buildClaudeContextBrief(
  company: CompanyRecord,
  selectedJob?: JobOpeningRecord | null
): string {
  const catMeta = CATEGORY_DEFINITIONS.find((c) => c.code === company.categoryCode);
  const guidance = getContactStrategyGuidance({
    employeeBand: company.employeeBand,
    categoryCode: company.categoryCode,
    publicProfessionalEmail: company.publicProfessionalEmail,
    emailVerificationStatus: company.emailVerificationStatus,
  });

  const roleTitle = selectedJob?.roleTitle || company.internshipRoleTitle;
  const jobUrl = selectedJob?.jobUrl || company.jobUrl;
  const workMode = selectedJob?.workMode || company.workMode;
  const jobLocation = selectedJob?.jobLocation || company.jobLocation;
  const deadline = selectedJob?.applicationDeadline || company.applicationDeadline;
  const eligibility =
    selectedJob?.indiaApplicantEligibility || company.indiaApplicantEligibility;
  const openingVerified =
    selectedJob?.openingLastVerifiedDate || company.openingLastVerifiedDate;

  const lines: string[] = [
    `# Claude Tailoring Brief: ${company.companyName}`,
    '',
    '## Instructions for Claude',
    '1. Customize my resume bullets and summary to align with the company profile, tech stack, and role below.',
    '2. Draft an individualized cold email and/or LinkedIn message for the target contact below.',
    '3. Only reference verified facts listed below; do NOT invent metrics, headcount, vacancies, or contact details.',
    '',
    '## Company Snapshot (Verified vs Estimated)',
    `- **Company**: ${company.companyName} (${company.recordId})`,
    `- **Category**: ${company.categoryCode}${catMeta ? ` — ${catMeta.name}` : ''}`,
    `- **Location**: ${company.country || 'Unknown'}${company.cityOrRegion ? `, ${company.cityOrRegion}` : ''}`,
    `- **Employee Band**: ${company.employeeBand || 'Unknown'}`,
    `- **Headcount Estimate**: ${company.employeeCountEstimate ? `${company.employeeCountEstimate} (estimate${company.headcountSourceUrl ? `, source: ${company.headcountSourceUrl}` : ', source not linked'})` : 'Not recorded'}`,
    `- **Industry**: ${company.industry || 'Not specified'}`,
    `- **Official Website**: ${company.websiteUrl || 'Not recorded'}`,
    `- **Careers Page**: ${company.careersUrl || 'Not recorded'}`,
    '',
    '## Product, Engineering & Fit',
    `- **Product / Service**: ${company.productOrServiceDesc || 'Not recorded'}`,
    `- **Relevant Teams / Roles**: ${company.relevantTeamsOrRoles || 'Not recorded'}`,
    `- **Tech Stack / Tools**: ${company.techStackOrTools || 'Not recorded'}`,
    `- **Why Company Fits Profile**: ${company.whyCompanyFitsProfile || 'Not recorded'}`,
    '',
    '## Internship / Role Context',
    `- **Internship Status**: ${selectedJob?.internshipStatus || company.internshipStatus}`,
    `- **Target Role**: ${roleTitle || 'Cold outreach / general engineering internship'}`,
    `- **Job URL**: ${jobUrl || 'None (cold outreach prospect)'}`,
    `- **Work Mode / Location**: ${workMode || 'Unknown'}${jobLocation ? ` (${jobLocation})` : ''}`,
    `- **India Applicant Eligibility**: ${eligibility || 'Unclear'}`,
    `- **Application Deadline**: ${deadline || 'None listed'}`,
    `- **Opening Last Verified**: ${openingVerified || 'Not verified'}`,
    '',
    '## Target Contact & Outreach Strategy',
    `- **Contact Name**: ${company.contactName || 'Not verified (do not invent)'}`,
    `- **Contact Title**: ${company.contactTitle || 'Not recorded'}`,
    `- **Contact LinkedIn**: ${company.contactLinkedInUrl || 'Not recorded'}`,
    `- **Public Email**: ${company.publicProfessionalEmail ? `${company.publicProfessionalEmail} (${company.emailVerificationStatus || 'Unverified'})` : 'None verified'}`,
    `- **Recommended Role Band Guidance**: ${guidance.matchedBandLabel} → ${guidance.primaryRoles}`,
    `- **Preferred Channel**: ${company.recommendedContactChannel || guidance.secondaryRoute}`,
  ];

  if (company.researchNotes || company.ownerNotes || selectedJob?.notes) {
    lines.push('', '## Research & Owner Notes');
    if (company.researchNotes) lines.push(`- **Research Notes**: ${company.researchNotes}`);
    if (company.ownerNotes) lines.push(`- **Owner Notes**: ${company.ownerNotes}`);
    if (selectedJob?.notes) lines.push(`- **Role Notes**: ${selectedJob.notes}`);
  }

  return lines.join('\n');
}

