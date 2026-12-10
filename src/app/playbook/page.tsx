'use client';

import { useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Mail,
  MessageSquare,
  Search,
  CalendarClock,
  Layers,
  Target,
  AlertTriangle,
  Sparkles,
  Terminal,
  Database,
} from 'lucide-react';
import {
  MASTER_PROSPECTING_PROMPT,
  buildMasterProspectingPrompt,
} from '@/lib/masterPrompt';

const EMAIL_TEMPLATE = `Hi [Name],

I came across [Company] while exploring companies working in [specific product/technology area]. I found your work on [specific product, feature or initiative] particularly interesting.

I'm a B.Tech student specialising in Artificial Intelligence and Data Science, with hands-on experience in Java, JavaScript, React, backend development and AI-based projects.

I've been building projects involving [one relevant project and what it does], and I'm looking to apply my engineering skills to real-world products.

I wanted to ask whether your team would consider a software engineering / AI engineering intern, even if there isn't a publicly listed opening currently.

Here are my profiles:
Portfolio: [Your portfolio URL]
GitHub: [Your GitHub URL]
Resume: [Resume URL]

I'd appreciate the opportunity to connect and discuss how I could contribute.

Regards,
[Your Name]
B.Tech – AI & Data Science`;

const LINKEDIN_MNC_EXAMPLE = `Hi [Name],
I recently applied for the [Role] internship at [Company]. I'm a B.Tech AI & Data Science student interested in software engineering and backend development.
I wanted to connect and learn a little about the engineering team and the internship process. I'd appreciate any guidance you could share.
Thank you!`;

interface CategoryPlaybook {
  id: string;
  code: string;
  title: string;
  examples: string;
  approach: string;
  whoToContact: string[];
  steps: string[];
  extraTitle?: string;
  extraText?: string;
  important?: string;
}

const CATEGORY_PLAYBOOKS: CategoryPlaybook[] = [
  {
    id: 'C1_GLOBAL_MNC',
    code: 'Category 1',
    title: 'Global MNCs and large enterprises',
    examples: 'Amazon, Microsoft, Labcorp, Zebra.',
    approach: 'Formal recruitment first',
    whoToContact: [
      'University / campus recruiter.',
      'Early-careers recruiter.',
      'Technical recruiter handling software engineering.',
      'Engineering manager for a relevant team, as a secondary route.',
    ],
    steps: [
      'Search the official careers page for internship roles.',
      'Check the eligibility criteria and graduation year.',
      'Apply through the official portal.',
      'Find the recruiter responsible for university or early-careers hiring on LinkedIn.',
      'Send a short LinkedIn message mentioning the role you applied for.',
      'If you have a genuine technical connection, approach an engineer for a referral.',
    ],
    extraTitle: 'Context',
    extraText:
      'Large companies generally have structured hiring processes. Randomly emailing a senior executive is usually less effective than reaching the right recruiter or hiring team.',
    important:
      "Don't send a generic internship request to the CEO of Amazon. Use the recruitment structure.",
  },
  {
    id: 'C2_IND_LARGE',
    code: 'Category 2',
    title: 'Large Indian product companies',
    examples:
      'Established Indian SaaS, fintech, e-commerce and developer-platform businesses.',
    approach: 'Recruiter + employee referral',
    whoToContact: [
      'Technical recruiter.',
      'University recruiter.',
      'Engineering manager.',
      'Software engineer working in your preferred domain.',
    ],
    steps: [
      'Find a suitable internship or entry-level role.',
      'Apply first if a matching vacancy exists.',
      'Identify 2–3 employees in the relevant engineering department.',
      'Ask one employee for guidance or a referral, rather than messaging everyone.',
      'Contact a recruiter with the exact role and job ID.',
    ],
    extraTitle: 'Context',
    extraText:
      'These companies often have dedicated technical recruitment teams, but engineering employees can help you understand teams and referral processes.',
    important:
      "Best strategy: A referral request should be specific. Don't ask strangers to refer you before they know what role you want.",
  },
  {
    id: 'C3_IND_MID',
    code: 'Category 3',
    title: 'Indian mid-size companies (100–499 employees)',
    examples: 'MyOperator and Datafoundry.',
    approach: 'Engineering manager first',
    whoToContact: [
      'Engineering manager.',
      'Head of Engineering.',
      'Technical team lead.',
      'Technical recruiter.',
    ],
    steps: [
      "Understand the company's product.",
      'Identify a specific engineering team.',
      'Find its manager or team lead on LinkedIn.',
      'Look at their recent posts or technical background.',
      'Explain how your skills could help that team.',
      'Ask whether they consider interns or project-based contributors.',
    ],
    extraTitle: 'Example for MyOperator',
    extraText:
      'Instead of writing "I am interested in working at MyOperator", write: "I noticed MyOperator works on communication automation, voice bots and integrations. I\'m interested in backend engineering and AI-based automation, and would love to explore whether I could contribute to API integrations or automation-related engineering work." That demonstrates that you understand the company.',
  },
  {
    id: 'C4_IND_SMALL',
    code: 'Category 4',
    title: 'Indian small established companies (50–99 employees)',
    examples: 'Superfans.',
    approach: 'CTO or Head of Engineering',
    whoToContact: [
      'CTO.',
      'Head of Engineering.',
      'Engineering manager.',
      'Founder, if the technical team is small.',
    ],
    steps: [
      "Check the company's product and technology.",
      'Identify the CTO or engineering head.',
      'Find a technical problem or product area that interests you.',
      'Show one relevant project from your portfolio.',
      'Ask whether they would consider a technical intern.',
    ],
    extraTitle: 'Your advantage',
    extraText:
      'You can propose a contribution rather than just asking for an internship. For example, for an e-commerce SaaS company, you could mention API integrations, analytics dashboards, backend optimisation or mobile-product features.',
  },
  {
    id: 'C5_IND_EARLY',
    code: 'Category 5',
    title: 'Indian early-stage startups (1–49 employees)',
    examples: 'Bluebex, Foreset AI, Wayam AI, Matrice AI and Infergent Labs.',
    approach: 'Founder or CTO directly',
    whoToContact: ['Founder.', 'Co-founder.', 'CTO.', 'Founding engineer.'],
    steps: [
      'Read the product website and understand what the startup is building.',
      'Find its founder and technical leadership.',
      'Study their product, recent launch or technical direction.',
      'Identify a relevant contribution you could make.',
      'Send a concise personalised email directly to the founder.',
      'Include your GitHub and portfolio.',
      'Ask for a short conversation or consideration for an internship.',
    ],
    extraTitle: 'Example for an AI startup',
    extraText:
      "You might mention that you're interested in LLM applications, evaluation, backend APIs, data pipelines or agent workflows. Then connect that interest to the company's actual product. Don't claim you can build an entire production AI platform. Offer a realistic contribution.",
  },
  {
    id: 'C6_INT_SCALE',
    code: 'Category 6',
    title: 'International established companies (50–5,000 employees)',
    examples: 'Supabase, Appfire and Circle.',
    approach: 'Open-source contribution + recruiter outreach',
    whoToContact: [
      'Technical recruiter.',
      'Engineering manager.',
      'Open-source maintainer.',
      'Developer relations team, where relevant.',
    ],
    steps: [
      'Check whether internships are available to candidates based in India.',
      "Read the company's hiring and remote-work policies.",
      'Explore its GitHub repositories.',
      'Find beginner-friendly issues or documentation improvements.',
      'Make a meaningful contribution if possible.',
      'Contact the relevant maintainer or recruiter with your contribution and internship interest.',
    ],
    extraTitle: 'A particularly useful approach for Supabase',
    extraText:
      "Don't just ask for an internship. Explore its open-source ecosystem, understand its repositories and make a small, meaningful contribution. That gives you a concrete reason to contact the engineering team.",
  },
  {
    id: 'C7_INT_EARLY',
    code: 'Category 7',
    title: 'International early-stage startups (1–49 employees)',
    examples: 'ORDENTRA and connic.',
    approach: 'Founder-led outreach',
    whoToContact: ['Founder.', 'CTO.', 'Founding engineer.'],
    steps: [
      'Understand what the startup is building.',
      'Check where its team operates and whether it can hire or host interns in India.',
      "Find the founder's professional email or LinkedIn.",
      'Explain why its product interests you.',
      'Show one relevant project.',
      'Ask whether remote internship or project-based collaboration is possible.',
    ],
    important:
      "Don't assume that a remote-first company can legally or practically hire an intern in India.",
  },
  {
    id: 'C8_NCR_LOCAL',
    code: 'Category 8',
    title: 'Delhi-NCR small and growing companies',
    examples: '1Buy.AI, Bikry, Nected, Jesty CRM and Procol.',
    approach: 'Direct founder/CTO outreach + local networking',
    whoToContact: [
      'Founder or co-founder.',
      'CTO.',
      'Engineering lead.',
      'Product/engineering manager.',
    ],
    steps: [
      'Identify the founder or technical decision-maker.',
      "Check the company's location and product.",
      'Send a personalised LinkedIn message or email.',
      "Mention that you're based in Greater Noida.",
      'Ask about internship or project-based opportunities.',
      'If the conversation goes well, ask whether a short office meeting would be possible.',
    ],
    extraTitle: 'Example',
    extraText:
      "For Nected, you could discuss backend engineering, APIs, workflow automation and rule engines. For 1Buy.AI, you could discuss data pipelines, AI-based sourcing and marketplace analytics. Don't send the same message to both.",
  },
];

export default function PlaybookPage() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [promptCompaniesInput, setPromptCompaniesInput] = useState('');
  const [loadingCrmCompanies, setLoadingCrmCompanies] = useState(false);

  async function copyText(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  async function loadUncontactedCompanies() {
    setLoadingCrmCompanies(true);
    try {
      const res = await fetch('/api/companies?outreachStatus=Not+contacted');
      const json = await res.json();
      const rows = (json.companies || []) as Array<{
        companyName: string;
        websiteUrl?: string | null;
        categoryCode: string;
        country?: string | null;
      }>;
      const formatted = rows
        .map(
          (c) =>
            `- ${c.companyName} (${c.websiteUrl || 'website TBD'} | ${c.categoryCode}${c.country ? ` | ${c.country}` : ''})`
        )
        .join('\n');
      setPromptCompaniesInput(formatted);
    } finally {
      setLoadingCrmCompanies(false);
    }
  }

  const visibleCategories =
    selectedCat === 'ALL'
      ? CATEGORY_PLAYBOOKS
      : CATEGORY_PLAYBOOKS.filter((c) => c.id === selectedCat);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-2 border-b border-neutral-800 pb-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400">
          <BookOpen className="h-4 w-4 text-emerald-400" />
          Personal Outreach Playbook & Application Guide
        </div>
        <h1 className="text-2xl font-semibold text-white">
          How to Approach & Apply Across Every Company Category
        </h1>
        <p className="max-w-3xl text-sm text-neutral-300">
          The biggest mistake in cold outreach is sending the same generic email to 40 companies saying,
          &ldquo;I am looking for an internship. Please let me know if you have any opportunities.&rdquo;
          Instead, approach each company differently depending on its size, hiring structure and the person you&apos;re contacting.
        </p>

        {/* Three Outcomes */}
        <div className="mt-4 grid grid-cols-1 gap-3 pt-2 md:grid-cols-3">
          {[
            '1. Find an advertised internship and apply.',
            '2. Get referred to the engineering team or hiring manager.',
            '3. Start a conversation with a founder or technical leader who may consider you for an internship, even without a vacancy.',
          ].map((goal) => (
            <div
              key={goal}
              className="rounded-lg border border-neutral-800 bg-neutral-950 p-3 text-xs font-medium text-neutral-200"
            >
              {goal}
            </div>
          ))}
        </div>

        {/* Section Jump Links */}
        <div className="flex flex-wrap gap-1.5 pt-3">
          {[
            { href: '#workflow', label: '1. 7-Step Workflow' },
            { href: '#categories', label: '2. 8 Category Playbooks' },
            { href: '#email-structure', label: '3. Email & LinkedIn Templates' },
            { href: '#contact-discovery', label: '4. Finding Contacts' },
            { href: '#follow-up-schedule', label: '5. Follow-Up Schedule' },
            { href: '#crm-organisation', label: '6. CRM Organisation & Daily Routine' },
            { href: '#priority-batch', label: '7. Batch Priority' },
            { href: '#repeatable-assets', label: '8. Reusable Assets' },
            { href: '#usable-prompts', label: '9. Usable Master Prompt' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-md border border-neutral-800 bg-neutral-950 px-2.5 py-1 text-xs font-medium text-neutral-300 hover:bg-neutral-900 hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </div>
      </div>

      {/* Section 1: 7-Step Process */}
      <section id="workflow" className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-sky-400" />
          <h2 className="text-lg font-semibold text-white">
            1. Your complete cold-outreach workflow (The 7-step process)
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: 'Step 1',
              title: 'Research the company',
              desc: 'Understand its product, technology, engineering team, recent updates and potential technical challenges.',
            },
            {
              step: 'Step 2',
              title: 'Find the right person',
              desc: 'Identify the founder, CTO, engineering manager or recruiter based on company size.',
            },
            {
              step: 'Step 3',
              title: 'Find their contact channel',
              desc: "Prefer verified professional email, followed by LinkedIn. Use the company's careers/contact page if neither is available.",
            },
            {
              step: 'Step 4',
              title: 'Prepare a personalised message',
              desc: "Explain why you're contacting that company, what you can contribute and which projects demonstrate your skills.",
            },
            {
              step: 'Step 5',
              title: 'Send your application material',
              desc: 'Include your portfolio, GitHub and resume. Keep the email short and relevant.',
            },
            {
              step: 'Step 6',
              title: 'Follow up',
              desc: "Follow up politely if there is no response. Don't send repeated messages every day.",
            },
            {
              step: 'Step 7',
              title: 'Update your CRM',
              desc: 'Record the contact, date, channel, response and next follow-up date.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-neutral-800 bg-neutral-950 p-4"
            >
              <div className="font-mono text-[11px] font-semibold text-neutral-500">
                {item.step}
              </div>
              <div className="mt-1 text-sm font-semibold text-white">{item.title}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: 8 Company Categories */}
      <section id="categories" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">
              2. How to approach each of your eight company categories
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCat('ALL')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                selectedCat === 'ALL'
                  ? 'bg-white text-black font-semibold'
                  : 'border border-neutral-800 bg-neutral-950 text-neutral-300 hover:bg-neutral-900'
              }`}
            >
              All 8 Categories
            </button>
            {CATEGORY_PLAYBOOKS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCat(c.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  selectedCat === c.id
                    ? 'bg-white text-black font-semibold'
                    : 'border border-neutral-800 bg-neutral-950 text-neutral-300 hover:bg-neutral-900'
                }`}
              >
                {c.code.replace('Category ', 'C')}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleCategories.map((cat) => (
            <div
              key={cat.id}
              id={cat.id}
              className="flex flex-col justify-between space-y-3 rounded-lg border border-neutral-800 bg-neutral-950 p-5"
            >
              <div className="space-y-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded border border-neutral-800 bg-black px-2 py-0.5 font-mono text-[11px] text-neutral-300">
                      {cat.code} · {cat.id}
                    </span>
                    <span className="text-xs font-medium text-emerald-400">
                      Approach: {cat.approach}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-white">{cat.title}</h3>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    <strong className="text-neutral-300">Examples:</strong> {cat.examples}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-neutral-800 bg-black p-3">
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                      Who to contact
                    </div>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-neutral-300">
                      {cat.whoToContact.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-md border border-neutral-800 bg-black p-3">
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                      Steps
                    </div>
                    <ol className="list-decimal space-y-1 pl-4 text-xs text-neutral-300">
                      {cat.steps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                  </div>
                </div>

                {cat.extraText && (
                  <div className="rounded-md border border-neutral-800 bg-neutral-900 p-3 text-xs text-neutral-300">
                    <div className="font-semibold text-white">{cat.extraTitle}</div>
                    <p className="mt-1 leading-relaxed">{cat.extraText}</p>
                  </div>
                )}

                {cat.id === 'C1_GLOBAL_MNC' && (
                  <div className="rounded-md border border-neutral-800 bg-black p-3 text-xs">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-semibold text-white">
                        Example LinkedIn message (MNC / Applied Role)
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('linkedin-mnc', LINKEDIN_MNC_EXAMPLE)}
                        className="inline-flex items-center gap-1 rounded border border-neutral-800 bg-neutral-900 px-2 py-0.5 text-[11px] text-neutral-200 hover:bg-neutral-800"
                      >
                        {copiedKey === 'linkedin-mnc' ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedKey === 'linkedin-mnc' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-neutral-300">
                      {LINKEDIN_MNC_EXAMPLE}
                    </pre>
                  </div>
                )}
              </div>

              {cat.important && (
                <div className="flex items-start gap-2 rounded-md border border-amber-800/70 bg-amber-950/30 p-2.5 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>
                    <strong>Important:</strong> {cat.important}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Actual Email Structure */}
      <section
        id="email-structure"
        className="rounded-lg border border-neutral-800 bg-neutral-950 p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="text-lg font-semibold text-white">
                3. The actual email structure you should use
              </h2>
              <p className="text-xs text-neutral-400">
                This is the most important part. Keep your email around 100–150 words.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => copyText('main-email', EMAIL_TEMPLATE)}
            className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200"
          >
            {copiedKey === 'main-email' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedKey === 'main-email' ? 'Copied Email Template' : 'Copy Email Structure'}
          </button>
        </div>

        <pre className="whitespace-pre-wrap rounded-md border border-neutral-800 bg-black p-4 font-sans text-xs leading-relaxed text-neutral-200">
          {EMAIL_TEMPLATE}
        </pre>

        <div className="flex items-start gap-2 rounded-md border border-amber-800/70 bg-amber-950/30 p-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            Do not send this unchanged to every company. Replace the first paragraph and technical contribution with something specific to that company (use <strong>Copy Brief for Claude</strong> in the Company Drawer to customize it per company).
          </span>
        </div>
      </section>

      {/* Section 4 & 5 side by side */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Section 4: Where and how to find contact details */}
        <section
          id="contact-discovery"
          className="rounded-lg border border-neutral-800 bg-neutral-950 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">
              4. Where and how to find contact details
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-800 text-neutral-400">
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 pr-3">Channel</th>
                  <th className="py-2">What to do</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800 text-neutral-300">
                {[
                  ['1', 'Official company website', 'Careers, contact or team pages'],
                  ['2', 'LinkedIn', 'Search company employees and leadership'],
                  ['3', 'Public professional email', 'Use only if publicly listed and verified'],
                  ['4', 'GitHub', 'Find maintainers for open-source projects'],
                  ['5', 'Company LinkedIn page', 'Ask for the correct recruitment contact'],
                  ['6', 'Networking', 'Events, alumni and technical communities'],
                ].map(([pri, ch, action]) => (
                  <tr key={pri}>
                    <td className="py-2 pr-3 font-mono font-semibold text-white">{pri}</td>
                    <td className="py-2 pr-3 font-medium text-neutral-200">{ch}</td>
                    <td className="py-2 text-neutral-400">{action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-md border border-neutral-800 bg-black p-3 text-xs space-y-2">
            <div className="font-semibold text-white">LinkedIn search examples</div>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Company Name CTO',
                'Company Name Founder',
                'Company Name Head of Engineering',
                'Company Name Technical Recruiter',
                'Company Name Engineering Manager',
              ].map((q) => (
                <span
                  key={q}
                  className="rounded border border-neutral-800 bg-neutral-900 px-2 py-0.5 font-mono text-[11px] text-neutral-300"
                >
                  {q}
                </span>
              ))}
            </div>
            <p className="text-neutral-400">
              You can also use LinkedIn&apos;s People tab and filter by current company. Avoid guessing emails such as <code className="font-mono text-neutral-300">firstname@company.com</code>. An unverified address can damage your credibility.
            </p>
          </div>
        </section>

        {/* Section 5: Follow-up schedule */}
        <section
          id="follow-up-schedule"
          className="rounded-lg border border-neutral-800 bg-neutral-950 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-amber-400" />
            <h2 className="text-lg font-semibold text-white">
              5. Your follow-up schedule
            </h2>
          </div>

          <div className="space-y-2.5 text-xs">
            {[
              {
                day: 'Day 0 — Initial email',
                desc: 'Send your personalised email with portfolio, GitHub and resume.',
              },
              {
                day: 'Day 5–7 — First follow-up',
                desc: 'Briefly refer to your previous email and reiterate your interest. (CRM default auto-schedules Follow-up 1 at +7 days.)',
              },
              {
                day: 'Day 10–12 — Second follow-up',
                desc: 'Send one final polite follow-up, possibly with a relevant new project or contribution. (CRM default schedules Follow-up 2 at +14 days — editable per company.)',
              },
              {
                day: 'Day 14+ — Close the loop',
                desc: 'Mark as no response and move on. If they reply at any stage, stop the follow-up sequence immediately.',
              },
            ].map((item) => (
              <div
                key={item.day}
                className="rounded-md border border-neutral-800 bg-black p-3"
              >
                <div className="font-semibold text-white">{item.day}</div>
                <p className="mt-1 text-neutral-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Section 6: CRM Organisation & Daily Routine */}
      <section
        id="crm-organisation"
        className="rounded-lg border border-neutral-800 bg-neutral-950 p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-sky-400" />
          <h2 className="text-lg font-semibold text-white">
            6. How to organise this in your CRM & suggested daily routine
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="overflow-x-auto lg:col-span-2">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-800 text-neutral-400">
                  <th className="py-2 pr-4">CRM field</th>
                  <th className="py-2">What you should enter</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800 text-neutral-300">
                {[
                  ['Company', 'Company name'],
                  ['Contact Name', 'Founder / CTO / recruiter'],
                  ['Contact Role', 'Their actual designation'],
                  ['Contact Channel', 'Email / LinkedIn / careers portal'],
                  ['Contact URL', 'Verified profile or email source'],
                  ['Priority', 'High / Medium / Low'],
                  ['Outreach Status', 'Not contacted / Email sent / LinkedIn message sent / Replied'],
                  ['First Contact Date', 'Date sent'],
                  ['Follow-up 1', 'Due date and status'],
                  ['Follow-up 2', 'Due date and status'],
                  ['Outcome', 'Rejected / Interview / Assessment / No response - move on'],
                ].map(([field, val]) => (
                  <tr key={field}>
                    <td className="py-1.5 pr-4 font-mono font-medium text-white">{field}</td>
                    <td className="py-1.5 text-neutral-400">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-md border border-neutral-800 bg-black p-4 space-y-3 text-xs">
            <div className="font-semibold text-white">Suggested daily routine</div>
            <ol className="list-decimal space-y-1.5 pl-4 text-neutral-300">
              <li>Research 5 companies.</li>
              <li>Identify 1–2 relevant contacts per company.</li>
              <li>Send 5 personalised emails or LinkedIn messages.</li>
              <li>Apply to relevant advertised vacancies separately.</li>
              <li>Spend 15–20 minutes updating follow-ups.</li>
            </ol>
            <p className="rounded border border-neutral-800 bg-neutral-900 p-2.5 text-neutral-300">
              Don&apos;t send 40 generic emails in one day. Five well-researched messages are a better starting point.
            </p>
          </div>
        </div>
      </section>

      {/* Section 7 & 8 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          id="priority-batch"
          className="rounded-lg border border-neutral-800 bg-neutral-950 p-5 space-y-3"
        >
          <h2 className="text-lg font-semibold text-white">
            7. Recommended priority for your 22-company batch
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-800 text-neutral-400">
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 pr-3">Companies</th>
                  <th className="py-2">Main approach</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800 text-neutral-300">
                {[
                  ['1', 'Bluebex, Foreset AI, Wayam AI, Matrice AI, Infergent Labs', 'Apply + founder/CTO outreach'],
                  ['2', 'Bikry, 1Buy.AI, Nected, Jesty CRM, Procol', 'Direct founder/CTO cold outreach'],
                  ['3', 'MyOperator, Datafoundry, Superfans', 'Engineering manager outreach'],
                  ['4', 'Amazon, Labcorp', 'Official application + recruiter contact'],
                  ['5', 'Supabase, Appfire, Circle, ORDENTRA, connic', 'Open-source / technical outreach + eligibility check'],
                ].map(([p, comps, app]) => (
                  <tr key={p}>
                    <td className="py-2 pr-3 font-mono font-semibold text-white">{p}</td>
                    <td className="py-2 pr-3 text-neutral-200">{comps}</td>
                    <td className="py-2 text-neutral-400">{app}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-start gap-2 rounded-md border border-rose-900/70 bg-rose-950/30 p-3 text-xs text-rose-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>
              For <strong>Labcorp</strong>, the reported deadline is <strong>11 December 2026</strong>, so check that listing immediately.
            </span>
          </div>
        </section>

        <section
          id="repeatable-assets"
          className="rounded-lg border border-neutral-800 bg-neutral-950 p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">
              8. Make your outreach system repeatable
            </h2>
          </div>
          <p className="text-xs text-neutral-400">
            Maintain three reusable assets and tailor your opening & contribution per company with Claude:
          </p>
          <div className="space-y-2.5 text-xs">
            <div className="rounded-md border border-neutral-800 bg-black p-3">
              <div className="font-semibold text-white">Master resume</div>
              <p className="mt-1 text-neutral-400">
                One strong software engineering resume, with small adjustments for AI/ML and backend roles (track each version in the CRM&apos;s <code className="font-mono text-neutral-300">Tailored Resume Version</code> field).
              </p>
            </div>
            <div className="rounded-md border border-neutral-800 bg-black p-3">
              <div className="font-semibold text-white">Portfolio / GitHub package</div>
              <p className="mt-1 text-neutral-400">
                A single link showing your strongest projects, technical contributions and contact details.
              </p>
            </div>
            <div className="rounded-md border border-neutral-800 bg-black p-3">
              <div className="font-semibold text-white">Company-specific outreach (3 separate audiences)</div>
              <p className="mt-1 text-neutral-400">
                One personalised opening paragraph and one contribution idea for each company. Keep three distinct cold-email approaches—one for <strong>founders/CTOs</strong>, one for <strong>engineering managers</strong>, and one for <strong>recruiters</strong>—rather than using one message for everyone.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Section 9: Usable Master Prompt Section */}
      <section
        id="usable-prompts"
        className="rounded-lg border border-neutral-800 bg-neutral-950 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-lg font-semibold text-white">
                9. Usable Master Prompt — Company Intelligence &amp; Internship Outreach Prospecting
              </h2>
              <p className="text-xs text-neutral-400">
                Load your CRM companies or paste a custom company list below, then copy the full Master Prompt directly into ChatGPT or Claude.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loadingCrmCompanies}
              onClick={loadUncontactedCompanies}
              className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-800 disabled:opacity-50"
            >
              <Database className="h-3.5 w-3.5 text-sky-400" />
              {loadingCrmCompanies ? 'Loading CRM...' : 'Load Uncontacted CRM Companies'}
            </button>
            <button
              type="button"
              onClick={() =>
                copyText(
                  'master-prompt',
                  buildMasterProspectingPrompt(promptCompaniesInput)
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200"
            >
              {copiedKey === 'master-prompt' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === 'master-prompt'
                ? 'Copied Master Prompt'
                : promptCompaniesInput.trim()
                ? 'Copy Master Prompt + Company List'
                : 'Copy Master Prompt'}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-300">
            Provided Company List (optional — appended to the bottom when copied)
          </label>
          <textarea
            rows={4}
            value={promptCompaniesInput}
            onChange={(e) => setPromptCompaniesInput(e.target.value)}
            placeholder="Paste company names/URLs here, or click 'Load Uncontacted CRM Companies' above..."
            className="mt-1.5 w-full rounded-md border border-neutral-800 bg-black p-3 font-mono text-xs text-neutral-200 placeholder:text-neutral-600 focus:border-neutral-600 focus:outline-none"
          />
        </div>

        <details className="rounded-md border border-neutral-800 bg-black">
          <summary className="cursor-pointer px-4 py-2.5 text-xs font-medium text-neutral-300 hover:text-white">
            View full Master Prompt text ({MASTER_PROSPECTING_PROMPT.split('\n').length} lines — Role, Sections 1–10 &amp; Final Objective)
          </summary>
          <pre className="max-h-[480px] overflow-y-auto whitespace-pre-wrap border-t border-neutral-800 p-4 font-sans text-xs leading-relaxed text-neutral-300">
            {MASTER_PROSPECTING_PROMPT}
          </pre>
        </details>
      </section>
    </div>
  );
}

