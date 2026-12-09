import { CATEGORY_DEFINITIONS, COMPANIES_IMPORT_HEADERS, DROPDOWNS } from './constants';

export interface DailyQuotaItem {
  code: string;
  name: string;
  countToday: number;
  target: number;
  remaining: number;
}

export function buildChatGptResearchPrompt(options: {
  today: string;
  quotas: DailyQuotaItem[];
  excludeCompanies?: string[];
  targetRoles?: string;
}): string {
  const needed = options.quotas.filter((q) => q.remaining > 0);
  const categoryLines = (needed.length > 0 ? needed : options.quotas)
    .map((q) => {
      const meta = CATEGORY_DEFINITIONS.find((c) => c.code === q.code);
      return `- **${q.code}** (${q.name} | Band: ${meta?.typicalEmployeeBand || ''} | Geo: ${meta?.geography || ''}): find **${q.remaining > 0 ? q.remaining : 5}** companies`;
    })
    .join('\n');

  const lines: string[] = [
    `Research internship-eligible companies for my daily batch (${options.today}) and output a downloadable Excel (.xlsx) file or structured table matching the exact \`Companies_Import\` schema below.`,
    '',
    '## Target Quotas Needed Today',
    categoryLines,
    '',
  ];

  if (options.targetRoles?.trim()) {
    lines.push(`## Target Roles / Focus`, options.targetRoles.trim(), '');
  }

  lines.push(
    '## Strict Data Quality & Safety Rules',
    '1. One row = one company. Never guess headcount from a domain or brand familiarity; provide `Headcount_Source_URL` where available and treat `Employee_Count_Estimate` as an estimate.',
    '2. Never invent contact names, vacancies, or personal emails. Only include `Public_Professional_Email` if explicitly verified from a public source (`Email_Verification_Status = Verified public email`); otherwise leave blank and fill `Recommended_Contact_Role` + `Recommended_Contact_Channel`.',
    '3. For international companies (`C1_GLOBAL_MNC`, `C6_INT_SCALE`, `C7_INT_EARLY`), explicitly check and set `India_Applicant_Eligibility` (`Eligible`, `Not eligible`, `Unclear`, `Not applicable`).',
    '4. Do not equate "No internship opening found" with "not hiring" — mark them as cold outreach prospects.',
    '5. Use valid `http://` or `https://` URLs in `Website_URL`, `Careers_URL`, `Job_URL`, `Opening_Source_URL`, and `Research_Source_URL_1`.',
    '',
    '## Canonical Sheet & Header Names (`Companies_Import`)',
    COMPANIES_IMPORT_HEADERS.join(', '),
    '',
    '## Allowed Dropdown Values (Use EXACT text only — never paraphrase)',
    'IMPORTANT: Do NOT write descriptive sentences like "Active relevant internship found", "No relevant internship opening found", or "India-based role". Copy the exact string from the lists below:',
    `- Internship_Status: ${DROPDOWNS.Internship_Status.join(' | ')}`,
    `- Work_Mode: ${DROPDOWNS.Work_Mode.join(' | ')}`,
    `- India_Applicant_Eligibility: ${DROPDOWNS.India_Applicant_Eligibility.join(' | ')}`,
    `- Email_Verification_Status: ${DROPDOWNS.Email_Verification_Status.join(' | ')}`,
    `- Priority: ${DROPDOWNS.Priority.join(' | ')}`,
    `- Outreach_Status: ${DROPDOWNS.Outreach_Status.join(' | ')}`
  );

  if (options.excludeCompanies && options.excludeCompanies.length > 0) {
    lines.push(
      '',
      `## Already in CRM — Do Not Repeat (${options.excludeCompanies.length})`,
      options.excludeCompanies.slice(0, 150).join(', ')
    );
  }

  return lines.join('\n');
}

