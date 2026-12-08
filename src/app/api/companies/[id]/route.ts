import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { categorizeCompany } from '@/lib/categorize';
import { URL_COMPANY_FIELDS } from '@/lib/companyFields';
import { getLocalDateString } from '@/lib/dates';
import { computeFollowUpState } from '@/lib/followup';
import {
  normalizeCompanyName,
  normalizeCountry,
  validateAndNormalizeUrl,
} from '@/lib/url';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const today = req.nextUrl.searchParams.get('today') || getLocalDateString();

  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      activities: {
        orderBy: [{ activityDate: 'desc' }, { createdAt: 'desc' }],
      },
      changeLogs: {
        orderBy: { createdAt: 'desc' },
        take: 50,
      },
      jobOpenings: {
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      },
    },
  });

  if (!company) {
    return NextResponse.json({ error: 'Company not found' }, { status: 404 });
  }

  const fu2Act = company.activities.find((a) => a.activityType === 'Follow-up 2 sent');
  const computedFollowUp = computeFollowUpState({
    outreachStatus: company.outreachStatus,
    firstContactDate: company.firstContactDate,
    followUp1Due: company.followUp1Due,
    followUp1Status: company.followUp1Status,
    followUp2Due: company.followUp2Due,
    followUp2Status: company.followUp2Status,
    nextFollowUpDate: company.nextFollowUpDate,
    followUpStatus: company.followUpStatus,
    outcome: company.outcome,
    followUp2SentDate: fu2Act?.activityDate ?? null,
    today,
  });

  return NextResponse.json({
    company: {
      ...company,
      computedFollowUp,
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const today = body._today || getLocalDateString();

    const existing = await prisma.company.findUnique({
      where: { id },
      include: { activities: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    // Validate URL fields if present in payload
    for (const urlField of URL_COMPANY_FIELDS) {
      if (urlField in body && body[urlField]) {
        const res = validateAndNormalizeUrl(String(body[urlField]));
        if (!res.valid) {
          return NextResponse.json({ error: res.error }, { status: 400 });
        }
      }
    }

    const updatedFields: Record<string, unknown> = {};
    const editableKeys = [
      'companyName',
      'websiteUrl',
      'careersUrl',
      'companyLinkedInUrl',
      'categoryCode',
      'country',
      'cityOrRegion',
      'employeeBand',
      'employeeCountEstimate',
      'headcountSourceUrl',
      'industry',
      'productOrServiceDesc',
      'relevantTeamsOrRoles',
      'techStackOrTools',
      'whyCompanyFitsProfile',
      'internshipStatus',
      'internshipRoleTitle',
      'jobUrl',
      'jobLocation',
      'workMode',
      'indiaApplicantEligibility',
      'jobPostedDate',
      'applicationDeadline',
      'openingLastVerifiedDate',
      'openingSourceUrl',
      'contactName',
      'contactTitle',
      'contactLinkedInUrl',
      'publicProfessionalEmail',
      'emailVerificationStatus',
      'recommendedContactRole',
      'recommendedContactChannel',
      'priority',
      'outreachStatus',
      'firstContactDate',
      'followUp1Due',
      'followUp1Status',
      'followUp2Due',
      'followUp2Status',
      'nextFollowUpDate',
      'followUpStatus',
      'outcome',
      'researchSourceUrl1',
      'researchSourceUrl2',
      'researchNotes',
      'ownerNotes',
      'resumeVersion',
      'pitchAngle',
    ] as const;

    let editedSet = new Set<string>();
    try {
      editedSet = new Set(JSON.parse(existing.manuallyEditedFields || '[]'));
    } catch {
      editedSet = new Set();
    }

    const changeEntries: Array<{
      companyId: string;
      field: string;
      oldValue: string | null;
      newValue: string | null;
      source: string;
    }> = [];

    for (const key of editableKeys) {
      if (key in body) {
        const nextVal = body[key] === '' ? null : body[key];
        const prevVal = existing[key];
        if ((prevVal ?? null) !== (nextVal ?? null)) {
          updatedFields[key] = nextVal;
          editedSet.add(key);
          changeEntries.push({
            companyId: id,
            field: key,
            oldValue: prevVal !== null && prevVal !== undefined ? String(prevVal) : null,
            newValue: nextVal !== null && nextVal !== undefined ? String(nextVal) : null,
            source: 'manual',
          });
        }
      }
    }

    // Re-normalize website / name / country if updated
    const nextCompanyName = String(
      updatedFields.companyName ?? existing.companyName
    ).trim();
    const nextWebsiteUrl =
      'websiteUrl' in updatedFields
        ? (updatedFields.websiteUrl as string | null)
        : existing.websiteUrl;
    const nextCountry =
      'country' in updatedFields
        ? (updatedFields.country as string | null)
        : existing.country;

    if ('websiteUrl' in updatedFields) {
      const urlCheck = validateAndNormalizeUrl(nextWebsiteUrl);
      updatedFields.normalizedDomain = urlCheck.isNonOfficialIdentityDomain
        ? null
        : urlCheck.normalizedDomain;
      updatedFields.normalizedWebsiteUrl = urlCheck.normalizedUrl;
    }
    if ('companyName' in updatedFields) {
      updatedFields.normalizedName = normalizeCompanyName(nextCompanyName);
    }
    if ('country' in updatedFields) {
      updatedFields.normalizedCountry = normalizeCountry(nextCountry) || null;
    }

    // Recalculate category if country/band updated and categoryCode wasn't explicitly locked
    if (
      !('categoryCode' in updatedFields) &&
      ('country' in updatedFields || 'employeeBand' in updatedFields) &&
      existing.categoryCode === 'REVIEW_REQUIRED'
    ) {
      const cat = categorizeCompany({
        categoryCode: null,
        country: nextCountry,
        employeeBand:
          'employeeBand' in updatedFields
            ? (updatedFields.employeeBand as string | null)
            : existing.employeeBand,
      });
      updatedFields.categoryCode = cat.categoryCode;
      updatedFields.classificationReason = cat.reason;
    } else if ('categoryCode' in updatedFields) {
      updatedFields.classificationReason = `Manually set to ${updatedFields.categoryCode}`;
    }

    // Follow-up workflow logic
    const nextOutreach = String(
      updatedFields.outreachStatus ?? existing.outreachStatus
    );
    let nextFirstContact =
      'firstContactDate' in updatedFields
        ? (updatedFields.firstContactDate as string | null)
        : existing.firstContactDate;

    if (
      (nextOutreach === 'Email sent' || nextOutreach === 'LinkedIn message sent') &&
      !nextFirstContact
    ) {
      nextFirstContact = today;
      updatedFields.firstContactDate = nextFirstContact;
    }

    // If firstContactDate changed and user didn't explicitly edit FU1/FU2 due dates in this call, recompute defaults
    const firstContactChanged =
      nextFirstContact !== existing.firstContactDate && Boolean(nextFirstContact);

    const fu2Act = existing.activities.find((a) => a.activityType === 'Follow-up 2 sent');
    const fuComputed = computeFollowUpState({
      outreachStatus: nextOutreach,
      firstContactDate: nextFirstContact,
      followUp1Due:
        'followUp1Due' in updatedFields
          ? (updatedFields.followUp1Due as string | null)
          : firstContactChanged
          ? null
          : existing.followUp1Due,
      followUp1Status: String(
        updatedFields.followUp1Status ?? existing.followUp1Status
      ),
      followUp2Due:
        'followUp2Due' in updatedFields
          ? (updatedFields.followUp2Due as string | null)
          : firstContactChanged
          ? null
          : existing.followUp2Due,
      followUp2Status: String(
        updatedFields.followUp2Status ?? existing.followUp2Status
      ),
      nextFollowUpDate:
        'nextFollowUpDate' in updatedFields
          ? (updatedFields.nextFollowUpDate as string | null)
          : existing.nextFollowUpDate,
      followUpStatus: String(
        updatedFields.followUpStatus ?? existing.followUpStatus
      ),
      outcome: String(updatedFields.outcome ?? existing.outcome),
      followUp2SentDate: fu2Act?.activityDate ?? null,
      today,
    });

    updatedFields.firstContactDate = fuComputed.firstContactDate;
    updatedFields.followUp1Due = fuComputed.followUp1Due;
    updatedFields.followUp1Status = fuComputed.followUp1Status;
    updatedFields.followUp2Due = fuComputed.followUp2Due;
    updatedFields.followUp2Status = fuComputed.followUp2Status;
    updatedFields.nextFollowUpDate = fuComputed.nextFollowUpDate;
    updatedFields.followUpStatus = fuComputed.followUpStatus;
    updatedFields.moveOnSuggested = fuComputed.moveOnSuggested;
    updatedFields.lastUpdatedDate = today;
    updatedFields.manuallyEditedFields = JSON.stringify(Array.from(editedSet));

    const updated = await prisma.$transaction(async (tx) => {
      const comp = await tx.company.update({
        where: { id },
        data: updatedFields,
        include: {
          activities: {
            orderBy: [{ activityDate: 'desc' }, { createdAt: 'desc' }],
          },
          changeLogs: {
            orderBy: { createdAt: 'desc' },
            take: 50,
          },
          jobOpenings: {
            orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
          },
        },
      });
      if (changeEntries.length > 0) {
        await tx.companyChangeLog.createMany({ data: changeEntries });
      }
      return comp;
    });

    return NextResponse.json({
      company: {
        ...updated,
        computedFollowUp: fuComputed,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update company' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await prisma.company.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

