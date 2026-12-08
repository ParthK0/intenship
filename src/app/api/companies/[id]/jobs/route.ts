import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { validateAndNormalizeUrl } from '@/lib/url';
import { getLocalDateString } from '@/lib/dates';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const jobs = await prisma.jobOpening.findMany({
    where: { companyId: id },
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
  });
  return NextResponse.json({ jobs });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const company = await prisma.company.findUnique({
      where: { id },
      include: { jobOpenings: true },
    });
    if (!company) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    const roleTitle = String(body.roleTitle ?? '').trim();
    if (!roleTitle) {
      return NextResponse.json({ error: 'Role title is required' }, { status: 400 });
    }

    for (const field of ['jobUrl', 'openingSourceUrl'] as const) {
      if (body[field]) {
        const res = validateAndNormalizeUrl(String(body[field]));
        if (!res.valid) {
          return NextResponse.json({ error: res.error }, { status: 400 });
        }
      }
    }

    const shouldBePrimary =
      Boolean(body.isPrimary) || company.jobOpenings.length === 0;

    const job = await prisma.$transaction(async (tx) => {
      if (shouldBePrimary) {
        await tx.jobOpening.updateMany({
          where: { companyId: id },
          data: { isPrimary: false },
        });
      }

      const created = await tx.jobOpening.create({
        data: {
          companyId: id,
          roleTitle,
          jobUrl: body.jobUrl || null,
          jobLocation: body.jobLocation || null,
          workMode: body.workMode || null,
          indiaApplicantEligibility: body.indiaApplicantEligibility || null,
          internshipStatus: body.internshipStatus || 'Open',
          jobPostedDate: body.jobPostedDate || null,
          applicationDeadline: body.applicationDeadline || null,
          openingLastVerifiedDate: body.openingLastVerifiedDate || getLocalDateString(),
          openingSourceUrl: body.openingSourceUrl || null,
          applicationStatus: body.applicationStatus || 'Not applied',
          resumeVersion: body.resumeVersion || null,
          pitchAngle: body.pitchAngle || null,
          isPrimary: shouldBePrimary,
          notes: body.notes || null,
        },
      });

      if (shouldBePrimary) {
        await tx.company.update({
          where: { id },
          data: {
            internshipRoleTitle: created.roleTitle,
            jobUrl: created.jobUrl,
            jobLocation: created.jobLocation,
            workMode: created.workMode,
            indiaApplicantEligibility:
              created.indiaApplicantEligibility ?? company.indiaApplicantEligibility,
            internshipStatus: created.internshipStatus,
            applicationDeadline: created.applicationDeadline,
            openingLastVerifiedDate: created.openingLastVerifiedDate,
            openingSourceUrl: created.openingSourceUrl,
            resumeVersion: created.resumeVersion ?? company.resumeVersion,
            pitchAngle: created.pitchAngle ?? company.pitchAngle,
            lastUpdatedDate: getLocalDateString(),
          },
        });
      }

      return created;
    });

    return NextResponse.json({ job }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create job opening' },
      { status: 500 }
    );
  }
}

