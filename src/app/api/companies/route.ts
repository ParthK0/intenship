import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { categorizeCompany } from '@/lib/categorize';
import { getLocalDateString } from '@/lib/dates';
import { computeFollowUpState } from '@/lib/followup';
import {
  normalizeCompanyName,
  normalizeCountry,
  validateAndNormalizeUrl,
} from '@/lib/url';
import { URL_COMPANY_FIELDS } from '@/lib/companyFields';
import type { Prisma } from '@prisma/client';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const search = (sp.get('search') ?? '').trim().toLowerCase();
  const category = sp.get('category') ?? '';
  const country = sp.get('country') ?? '';
  const employeeBand = sp.get('employeeBand') ?? '';
  const industry = sp.get('industry') ?? '';
  const internshipStatus = sp.get('internshipStatus') ?? '';
  const priority = sp.get('priority') ?? '';
  const outreachStatus = sp.get('outreachStatus') ?? '';
  const followUpQueue = sp.get('followUpQueue') ?? ''; // due_today | overdue | upcoming | move_on_suggested | stopped
  const sortBy = sp.get('sortBy') ?? 'updatedAt';
  const sortDir = sp.get('sortDir') === 'asc' ? 'asc' : 'desc';
  const today = sp.get('today') || getLocalDateString();

  const where: Prisma.CompanyWhereInput = {};
  if (category && category !== 'ALL') where.categoryCode = category;
  if (country) where.country = country;
  if (employeeBand) where.employeeBand = employeeBand;
  if (industry) where.industry = industry;
  if (internshipStatus) where.internshipStatus = internshipStatus;
  if (priority) where.priority = priority;
  if (outreachStatus) where.outreachStatus = outreachStatus;

  const orderMap: Record<string, Prisma.CompanyOrderByWithRelationInput> = {
    companyName: { companyName: sortDir },
    categoryCode: { categoryCode: sortDir },
    country: { country: sortDir },
    employeeBand: { employeeBand: sortDir },
    industry: { industry: sortDir },
    internshipStatus: { internshipStatus: sortDir },
    priority: { priority: sortDir },
    outreachStatus: { outreachStatus: sortDir },
    dateAdded: { dateAdded: sortDir },
    nextFollowUpDate: { nextFollowUpDate: sortDir },
    updatedAt: { updatedAt: sortDir },
  };

  const companies = await prisma.company.findMany({
    where,
    include: {
      activities: {
        orderBy: [{ activityDate: 'desc' }, { createdAt: 'desc' }],
      },
      jobOpenings: {
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      },
    },
    orderBy: orderMap[sortBy] ?? { updatedAt: 'desc' },
  });

  // Enrich with real-time follow-up computations & apply search/queue filters
  const enriched = companies
    .map((c) => {
      const fu2Act = c.activities.find((a) => a.activityType === 'Follow-up 2 sent');
      const computed = computeFollowUpState({
        outreachStatus: c.outreachStatus,
        firstContactDate: c.firstContactDate,
        followUp1Due: c.followUp1Due,
        followUp1Status: c.followUp1Status,
        followUp2Due: c.followUp2Due,
        followUp2Status: c.followUp2Status,
        nextFollowUpDate: c.nextFollowUpDate,
        followUpStatus: c.followUpStatus,
        outcome: c.outcome,
        followUp2SentDate: fu2Act?.activityDate ?? null,
        today,
      });

      return {
        ...c,
        computedFollowUp: computed,
      };
    })
    .filter((c) => {
      if (search) {
        const hay = [
          c.companyName,
          c.recordId,
          c.country,
          c.cityOrRegion,
          c.industry,
          c.internshipRoleTitle,
          c.contactName,
          c.contactTitle,
          c.websiteUrl,
          c.techStackOrTools,
          c.researchNotes,
          c.ownerNotes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }

      if (followUpQueue === 'due_today') {
        return c.computedFollowUp.isDueToday;
      }
      if (followUpQueue === 'overdue') {
        return c.computedFollowUp.isOverdue;
      }
      if (followUpQueue === 'move_on_suggested') {
        return c.computedFollowUp.moveOnSuggested;
      }
      if (followUpQueue === 'upcoming') {
        return Boolean(
          c.computedFollowUp.nextFollowUpDate && c.computedFollowUp.nextFollowUpDate > today
        );
      }
      if (followUpQueue === 'stopped') {
        return (
          c.computedFollowUp.followUpStatus === 'Reply received - stop' ||
          c.computedFollowUp.followUpStatus === 'No response - move on' ||
          c.computedFollowUp.followUpStatus === 'Closed'
        );
      }
      return true;
    });

  // Collect filter facets from full set
  const allFacetRows = await prisma.company.findMany({
    select: {
      country: true,
      employeeBand: true,
      industry: true,
    },
  });

  const countries = Array.from(
    new Set(allFacetRows.map((r) => r.country).filter((x): x is string => Boolean(x)))
  ).sort();
  const employeeBands = Array.from(
    new Set(allFacetRows.map((r) => r.employeeBand).filter((x): x is string => Boolean(x)))
  ).sort();
  const industries = Array.from(
    new Set(allFacetRows.map((r) => r.industry).filter((x): x is string => Boolean(x)))
  ).sort();

  return NextResponse.json({
    companies: enriched,
    facets: { countries, employeeBands, industries },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const companyName = String(body.companyName ?? '').trim();
    if (!companyName) {
      return NextResponse.json({ error: 'Company_Name is required.' }, { status: 400 });
    }

    const websiteCheck = validateAndNormalizeUrl(body.websiteUrl);
    if (!websiteCheck.valid) {
      return NextResponse.json({ error: websiteCheck.error }, { status: 400 });
    }
    for (const urlField of URL_COMPANY_FIELDS) {
      if (urlField === 'websiteUrl') continue;
      if (body[urlField]) {
        const res = validateAndNormalizeUrl(String(body[urlField]));
        if (!res.valid) {
          return NextResponse.json({ error: `${urlField}: ${res.error}` }, { status: 400 });
        }
      }
    }

    const cat = categorizeCompany({
      categoryCode: body.categoryCode,
      country: body.country,
      employeeBand: body.employeeBand,
    });

    const today = getLocalDateString();
    const outreachStatus = body.outreachStatus || 'Not contacted';
    const firstContactDate =
      body.firstContactDate ||
      (outreachStatus === 'Email sent' || outreachStatus === 'LinkedIn message sent'
        ? today
        : null);

    const fu = computeFollowUpState({
      outreachStatus,
      firstContactDate,
      followUp1Due: body.followUp1Due ?? null,
      followUp1Status: body.followUp1Status || 'Not due',
      followUp2Due: body.followUp2Due ?? null,
      followUp2Status: body.followUp2Status || 'Not due',
      nextFollowUpDate: body.nextFollowUpDate ?? null,
      followUpStatus: body.followUpStatus || 'Not started',
      outcome: body.outcome || 'Pending',
      today,
    });

    const recordId =
      String(body.recordId ?? '').trim() ||
      `CMP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const created = await prisma.company.create({
      data: {
        recordId,
        dateAdded: body.dateAdded || today,
        companyName,
        websiteUrl: body.websiteUrl || null,
        careersUrl: body.careersUrl || null,
        companyLinkedInUrl: body.companyLinkedInUrl || null,
        categoryCode: cat.categoryCode,
        country: body.country || null,
        cityOrRegion: body.cityOrRegion || null,
        employeeBand: body.employeeBand || null,
        employeeCountEstimate: body.employeeCountEstimate || null,
        headcountSourceUrl: body.headcountSourceUrl || null,
        industry: body.industry || null,
        productOrServiceDesc: body.productOrServiceDesc || null,
        relevantTeamsOrRoles: body.relevantTeamsOrRoles || null,
        techStackOrTools: body.techStackOrTools || null,
        whyCompanyFitsProfile: body.whyCompanyFitsProfile || null,
        internshipStatus: body.internshipStatus || 'Not checked',
        internshipRoleTitle: body.internshipRoleTitle || null,
        jobUrl: body.jobUrl || null,
        jobLocation: body.jobLocation || null,
        workMode: body.workMode || null,
        indiaApplicantEligibility: body.indiaApplicantEligibility || null,
        jobPostedDate: body.jobPostedDate || null,
        applicationDeadline: body.applicationDeadline || null,
        openingLastVerifiedDate: body.openingLastVerifiedDate || null,
        openingSourceUrl: body.openingSourceUrl || null,
        contactName: body.contactName || null,
        contactTitle: body.contactTitle || null,
        contactLinkedInUrl: body.contactLinkedInUrl || null,
        publicProfessionalEmail: body.publicProfessionalEmail || null,
        emailVerificationStatus: body.emailVerificationStatus || null,
        recommendedContactRole: body.recommendedContactRole || null,
        recommendedContactChannel: body.recommendedContactChannel || null,
        priority: body.priority || 'Medium',
        outreachStatus,
        firstContactDate: fu.firstContactDate,
        followUp1Due: fu.followUp1Due,
        followUp1Status: fu.followUp1Status,
        followUp2Due: fu.followUp2Due,
        followUp2Status: fu.followUp2Status,
        nextFollowUpDate: fu.nextFollowUpDate,
        followUpStatus: fu.followUpStatus,
        outcome: body.outcome || 'Pending',
        lastUpdatedDate: today,
        researchSourceUrl1: body.researchSourceUrl1 || null,
        researchSourceUrl2: body.researchSourceUrl2 || null,
        researchNotes: body.researchNotes || null,
        ownerNotes: body.ownerNotes || null,
        normalizedDomain: websiteCheck.isNonOfficialIdentityDomain
          ? null
          : websiteCheck.normalizedDomain,
        normalizedWebsiteUrl: websiteCheck.normalizedUrl,
        normalizedName: normalizeCompanyName(companyName),
        normalizedCountry: normalizeCountry(body.country) || null,
        classificationReason: cat.reason,
        manuallyEditedFields: JSON.stringify(['companyName']),
      },
    });

    return NextResponse.json({ company: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create company' },
      { status: 500 }
    );
  }
}

