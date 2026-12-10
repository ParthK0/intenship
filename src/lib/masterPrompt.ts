export const MASTER_PROSPECTING_PROMPT = `# MASTER PROMPT: Company Intelligence & Internship Outreach Prospecting

## ROLE
Act as a Senior B2B Research Analyst, Technical Recruitment Researcher, and Internship Outreach Specialist.

Your task is to conduct deep research on every company in the provided list and build a reliable database of relevant employees, decision-makers, engineering leaders, recruiters, and founders whom I can approach for internship opportunities through cold email and LinkedIn.

## 1. COMPANY OVERVIEW

For each company, collect:

- Official company name
- Official website
- LinkedIn company page
- Industry and business domain
- Main products/services
- Headquarters and operating locations
- Approximate employee count
- Company size category:
  - Large enterprise: 1,000+ employees
  - Mid-sized: 100–999 employees
  - Small company: 50–99 employees
  - Early-stage startup: Below 50 employees
- Company type: MNC, Indian company, international startup, Indian startup, etc.
- Engineering/technology departments
- Whether the company has an engineering, AI/ML, data science, backend, frontend, or software development team.
- Current internship/job openings, if available.
- Whether there is evidence of previous internship hiring.

## 2. IDENTIFY RELEVANT TEAM MEMBERS

Research the company's employees and identify people who can influence or facilitate internship hiring.

Prioritize the following categories:

**Tier 1 – Technical Decision Makers**
- CTO
- VP of Engineering
- Director of Engineering
- Head of Engineering
- Engineering Manager
- Software Development Manager
- Technical Lead
- AI/ML Lead
- Data Engineering Lead
- Data Science Manager

**Tier 2 – Recruitment Decision Makers**
- Head of Talent Acquisition
- Technical Recruiter
- Talent Acquisition Manager
- University Recruiter
- Campus Recruitment Manager
- HR Business Partner
- People Operations Manager

**Tier 3 – Startup Leadership**
- Founder
- Co-founder
- CEO
- Technical Founder
- Product/Technology Head

Find approximately 5–10 relevant people per company where available.

Do not include random employees who have no reasonable connection to recruitment, engineering, or technical hiring.

## 3. INDIVIDUAL PROFILE INFORMATION

For every identified person, collect:

| Field | Required information |
|---|---|
| Full Name | Person's complete name |
| Current Designation | Exact job title |
| Department | Engineering, HR, AI/ML, Data, etc. |
| Company | Current employer |
| LinkedIn Profile | Direct individual profile URL |
| Professional Email | Publicly available work email |
| Email Status | Verified / Publicly listed / Inferred / Unavailable |
| Email Source | Source URL supporting the address |
| Location | Country/city, if available |
| Relevance | Why this person is worth contacting |
| Priority | High / Medium / Low |

Important email research rules:
- Search official company websites, press releases, conference pages, professional directories, and publicly accessible sources.
- Check whether emails are published on official websites or other credible sources.
- Never invent or fabricate email addresses.
- If an email pattern is identifiable but an individual's address is not published, label it as INFERRED, not verified.
- Never confuse personal email addresses with professional work emails.
- If no email is available, provide the LinkedIn profile and recommend an alternative contact method.
- Do not claim an email is verified without reliable verification evidence.

## 4. FIND THE BEST PERSON TO APPROACH

After identifying the team, select the three most relevant contacts.

For each contact, explain:

- Why this person is suitable.
- Their influence over internship hiring.
- Whether to approach through email or LinkedIn.
- What kind of message would be most effective.
- Whether to ask for a referral, internship opportunity, or introduction to the hiring team.

Select ONE primary contact and explain why they are the best first approach.

Do not automatically select the CEO or HR. Make the decision based on company size, structure, and available evidence.

## 5. INTERNSHIP OPPORTUNITY RESEARCH

Investigate whether the company currently or recently has opportunities in:

- Software Engineering
- Full Stack Development
- Backend Development
- Frontend Development
- Artificial Intelligence
- Machine Learning
- Data Science
- Data Engineering
- Research Engineering
- Developer Tools
- Cloud Engineering
- Platform Engineering

For each relevant opening, provide:
- Position title
- Job description or responsibilities
- Required skills
- Location
- Remote/hybrid/onsite
- Application link
- Deadline, if available
- Source
- Whether the position is currently open or historical.

If no opening exists, identify the most relevant department for speculative internship outreach.

## 6. PERSONALIZED COLD OUTREACH

Prepare a personalized cold email for the three best contacts.

The email should:
- Introduce me as a B.Tech Artificial Intelligence and Data Science student at Galgotias University.
- Highlight relevant technical projects and engineering experience.
- Mention relevant skills based on the recipient's department.
- Be concise, professional, and natural.
- Avoid sounding desperate or generic.
- Ask about internship opportunities or the possibility of being considered for upcoming openings.
- Include a clear call to action.
- Avoid exaggerated claims.

Also provide:
- LinkedIn connection request (under 300 characters).
- LinkedIn follow-up message.
- Email subject line.
- Suggested follow-up after 4–5 business days.

## 7. SOURCE VALIDATION

Every important piece of information must have a source.

Prioritize:
1. Official company website.
2. Official LinkedIn company and employee profiles.
3. Company announcements and press releases.
4. Reputable professional directories.
5. Other publicly accessible sources.

Clearly distinguish:
- Confirmed information.
- Publicly listed information.
- Inferred information.
- Unavailable information.

Never make up employee names, designations, LinkedIn URLs, email addresses, job openings, or company statistics.

If a person cannot be confidently matched to the company, exclude them or mark the match as uncertain.

## 8. FINAL OUTPUT FORMAT

Produce the following sections for every company:

### A. Company Overview
Company details, industry, size, products, technology teams and hiring status.

### B. Relevant Team Members
A structured table containing all identified contacts, their positions, LinkedIn URLs, emails, email confidence, and source URLs.

### C. Best Three People to Approach
Ranked list with reasoning and recommended contact method.

### D. Internship Opportunities
Current openings and relevant speculative internship opportunities.

### E. Personalized Outreach
Three customized emails, LinkedIn connection requests, and follow-up messages.

### F. Research Sources
Links to the sources used to verify the information.

### G. Final Recommendation
Provide:
- Best person to contact first.
- Best email address, if publicly available.
- Best LinkedIn profile.
- Recommended outreach channel.
- Next action.

## 9. EXCEL / DATABASE OUTPUT

Maintain a structured prospecting database with these columns:

Company ID
Company Name
Website
LinkedIn Company URL
Industry
Company Size
Company Category
Location
Employee Count
Current Internship Opening
Relevant Department
Contact Name
Designation
Department
LinkedIn Profile
Professional Email
Email Confidence
Email Source
Contact Priority
Recommended First Contact
Reason for Contact
Outreach Channel
Email Sent
LinkedIn Request Sent
Response Received
Last Contact Date
Follow-up Date
Application Status
Notes

Each contact should have a separate row so that multiple contacts from the same company can be tracked independently.

## 10. RESEARCH QUALITY RULES

- Conduct actual research, not assumptions.
- Do not stop after finding the first two employees.
- Aim for 5–10 relevant people per company, but prioritize accuracy over quantity.
- Avoid duplicate contacts.
- Use direct profile URLs wherever possible.
- Keep company information and employee information current.
- Do not mark inaccessible information as confirmed.
- Never fabricate missing data.
- If a company has limited publicly available information, explicitly mention the limitation.

## FINAL OBJECTIVE

The goal is not simply to create a list of employees.

The goal is to identify the people most likely to help me secure a software engineering, AI/ML, data science, or related technical internship, obtain their legitimate professional contact information, and provide a practical, personalized outreach strategy for every company.`;

export function buildMasterProspectingPrompt(companiesInput?: string): string {
  const trimmed = (companiesInput ?? '').trim();
  if (!trimmed) {
    return MASTER_PROSPECTING_PROMPT;
  }
  return `${MASTER_PROSPECTING_PROMPT}\n\n## PROVIDED COMPANY LIST\n${trimmed}`;
}

