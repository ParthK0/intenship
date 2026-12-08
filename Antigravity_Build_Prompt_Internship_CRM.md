# Antigravity Build Prompt — Internship Company CRM

Build a polished, responsive, local-first Internship Company CRM for my internship search. The attached workbook `Internship_CRM_Antigravity_Import_Template.xlsx` is the canonical import format. Read `START_HERE`, `Companies_Import`, `Follow_Up_Log`, `Category_Guide`, and `Dropdown_Lists` before implementing the importer.

## My objective
I will receive a daily batch of researched companies from ChatGPT (up to five companies in each of seven categories). I will upload the `.xlsx` file into this app. The app must import the company records, identify duplicates, sort them into the correct categories, make company websites and job links clickable, and let me manage cold outreach and follow-ups manually.

This is a company research and outreach tracker. Do not send emails, submit job applications, scrape private data, or contact anyone automatically.

## Recommended stack
Use the existing repository's conventions if present. Otherwise use:
- Next.js App Router + TypeScript
- Tailwind CSS and a clean component system
- Prisma ORM + SQLite for local development (keep the data layer easy to move to PostgreSQL later)
- A maintained XLSX parsing library such as `xlsx` / SheetJS
- Zod or equivalent schema validation

Do not overwrite existing work without inspecting the repository first. Build a working end-to-end application, not just static mockups.

## Core screens

### 1. Dashboard
Show KPI cards for:
- Total companies
- Active internship openings
- Cold outreach prospects (no relevant internship opening found)
- Not contacted / ready to contact
- Contacted
- Replies received
- Follow-ups due today
- Overdue follow-ups
- No response — move on

Add charts or compact summaries for companies by the seven categories, country, internship status, and outreach status. Add a clear "Import companies" action and a "Due today" list.

### 2. Company database
Display a searchable, sortable, filterable table. Required columns: company, category, country, employee band, industry, internship status, role title, website, contact name/role, outreach status, priority, next follow-up date.

Each company row should open a detail page/drawer containing all imported fields, source links, job links, contact details, research notes, and activity history.

Website, career-page, job, LinkedIn and source URLs must be clickable external links, opened safely in a new tab. Normalize URLs for matching, but preserve the original imported URLs for display and auditing.

### 3. Seven category views
Provide these exact category filters, using `Category_Code` from `Category_Guide`:
- `C1_GLOBAL_MNC` — Global MNCs and large enterprises
- `C2_IND_LARGE` — Large Indian product companies
- `C3_IND_MID` — Indian mid-size product/technology companies
- `C4_IND_SMALL` — Indian small established companies
- `C5_IND_EARLY` — Indian early-stage startups
- `C6_INT_SCALE` — International established companies and scaleups
- `C7_INT_EARLY` — International early-stage startups

Also provide a `REVIEW_REQUIRED` queue for rows with incomplete or conflicting classification data.

### 4. Excel importer
The importer is a critical feature. It must:
1. Accept `.xlsx` files.
2. Let me choose the `Companies_Import` and `Follow_Up_Log` sheets.
3. Identify fields by the exact header names in the workbook; matching should be case-insensitive and tolerant of leading/trailing spaces.
4. Show a preview: row count, valid rows, invalid rows, possible duplicates, and fields that will be imported or updated.
5. Validate each row. `Company_Name` is required. Do not import completely blank rows. Validate URL fields as HTTP/HTTPS URLs where present. Validate dates and category/status values.
6. Allow me to download or view an error report for invalid rows.
7. Require an explicit confirmation before writing data to the database.
8. Save an import batch record with filename, timestamp, number imported, number skipped, and validation errors.
9. Be idempotent: re-uploading the same batch must not create duplicate companies.
10. Preserve manually edited values and outreach history when importing an updated company row. Show a field-level comparison and let me choose whether to update existing data, keep existing data, or skip the duplicate.

### 5. Automatic categorisation and sorting
- If `Category_Code` is populated with a valid code, use it.
- If the category is blank, infer a category only when both country/geography and employee band are known and unambiguous.
- If the data is incomplete or inconsistent, set the category to `REVIEW_REQUIRED` and explain why.
- Never guess company headcount from its domain, brand familiarity, funding stage, or website design.
- Treat employee count as an estimate unless its source verifies it.
- Sort/filter by category, country, employee band, industry, internship status, priority, outreach status, date added, and next follow-up date.

### 6. Duplicate detection
Primary match: normalized official website domain (lowercase hostname, remove `www.`, remove trailing slash and common tracking parameters).
Secondary match: normalized company name + country.
Do not match companies using a LinkedIn URL or a job-board URL as the primary company identity. Show probable matches for human review; do not silently merge distinct legal entities or subsidiaries.

### 7. Contact strategy helper
Use the following as suggested contact roles only. The app should display them as guidance, not invent an individual's name or email:
- 1–9 employees: Founder / Co-founder / CTO
- 10–49: CTO / Founder / Engineering Lead
- 50–99: CTO / Head of Engineering / Engineering Manager
- 100–499: Engineering Manager / Team Lead / Technical Recruiter
- 500–4,999: Technical Recruiter / Engineering Manager
- 5,000+: Early Careers / University Recruiter; engineering employee referral as secondary route

Only store public professional emails that were explicitly verified from a source. If no verified email exists, show the suggested contact role and a LinkedIn/company contact route instead.

### 8. Follow-up workflow
Follow-up logic must be predictable and visible:
- When I mark initial outreach as `Email sent` or `LinkedIn message sent`, require/record `First_Contact_Date`.
- Default Follow-up 1 due date = first contact date + 7 calendar days.
- Default Follow-up 2 due date = first contact date + 14 calendar days.
- Allow me to edit either due date manually.
- Provide statuses: Not due, Due, Sent, Skipped, Cancelled, Replied.
- When I log Follow-up 1 sent, keep Follow-up 2 scheduled unless the company has replied or I close the record.
- If a reply is logged at any point, stop/cancel pending reminders and set follow-up state to `Reply received - stop`.
- If Follow-up 2 is sent and there is still no reply after 7 more calendar days, suggest `No response - move on`; require my confirmation before closing/archiving.
- Never send emails or messages automatically. Follow-ups are reminders/tasks for me to perform.
- Show due-today and overdue queues. Use the user's local timezone.

### 9. Follow-up activity log
Use the `Follow_Up_Log` sheet as an append-only activity import. Allow me to add activities manually in the app with:
- Activity date and type
- Channel (email, LinkedIn, referral, etc.)
- Contact and role
- Subject/message reference
- Short summary
- Reply status
- Next action and next follow-up date
- Outcome and optional thread/proof URL

A company can have many activity records. Keep the company master row separate from the activity log.

### 10. Company status and outcomes
Use the workbook's dropdown lists. Make it easy to update:
- Internship status: Open / No internship opening found / Unclear / No relevant role / Not checked
- Outreach status: Not contacted / Researching contact / Ready to contact / Email sent / LinkedIn message sent / Replied / Closed / Move on
- Outcome: Pending / Interview / Assessment / Rejected / No response - move on / Not suitable / Keep in touch / Opportunity found

### 11. Data quality and safety
- Keep source URLs and verification dates visible.
- Clearly distinguish verified facts from estimates and unknown values.
- Never fabricate vacancies, employee counts, contact names, personal email addresses, or international applicant eligibility.
- Do not treat "no internship opening found" as "the company is not hiring".
- For international openings, display India applicant eligibility as Eligible / Not eligible / Unclear / Not applicable.
- Do not send emails, submit applications, or scrape behind login walls.
- Provide export to `.xlsx` and `.csv` so I can back up my data.

## Design direction
Professional, minimal CRM dashboard. Use a compact sidebar, strong table filtering, useful empty states, clear overdue indicators, accessible contrast, responsive layout, and restrained color. Avoid a marketing landing page. The main task is managing companies quickly.

## Acceptance tests
1. I can upload the supplied workbook and preview its rows before import.
2. Blank template rows are ignored.
3. A row with a valid category appears in the correct category view.
4. A row without enough categorisation data appears in `REVIEW_REQUIRED`.
5. Re-uploading the same company does not create a duplicate.
6. Website and job URLs open correctly.
7. Setting first contact date creates default +7 and +14 day follow-up dates.
8. A reply stops pending follow-up reminders.
9. The due-today and overdue queues update based on dates.
10. After the second follow-up and a 7-day no-reply buffer, the app suggests moving on but waits for my confirmation.
11. Exported data can be re-imported without duplicate company records.
12. No email or application is ever sent automatically.

Build the app in small milestones, run it, and verify these flows with test data. Do not mark features complete until they work end-to-end.
