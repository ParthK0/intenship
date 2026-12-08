import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { validateAndNormalizeUrl } from '@/lib/url';
import { getLocalDateString } from '@/lib/dates';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; jobId: string }> }
) {
  try {
    const { id, jobId } = await context.params;
    const body = await req.json();

    const existing = await prisma.jobOpening.findFirst({
      where: { id: jobId, companyId: id },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Job opening not found' }, { status: 404 });
    }

    for (const field of ['jobUrl', 'openingSourceUrl'] as const) {
      if (field in body && body[field]) {
        const check = validateAndNormalizeUrl(String(body[field]));
        if (!check.valid) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.isPrimary === true) {
        await tx.jobOpening.updateMany({
          where: { companyId: id },
          data: { isPrimary: false },
        });
      }

      const job = await tx.jobOpening.update({
        where: { id: jobId },
        data: {
          roleTitle: body.roleTitle ?? existing.roleTitle,
          jobUrl: 'jobUrl' in body ? body.jobUrl || null : existing.jobUrl,
          jobLocation: 'jobLocation' in body ? body.jobLocation || null : existing.jobLocation,
          workMode: 'workMode' in body ? body.workMode || null : existing.workMode,
          indiaApplicantEligibility:
            'indiaApplicantEligibility' in body
              ? body.indiaApplicantEligibility || null
              : existing.indiaApplicantEligibility,
          internshipStatus: body.internshipStatus ?? existing.internshipStatus,
          jobPostedDate:
            'jobPostedDate' in body ? body.jobPostedDate || null : existing.jobPostedDate,
          applicationDeadline:
            'applicationDeadline' in body
              ? body.applicationDeadline || null
              : existing.applicationDeadline,
          openingLastVerifiedDate:
            'openingLastVerifiedDate' in body
              ? body.openingLastVerifiedDate || null
              : existing.openingLastVerifiedDate,
          openingSourceUrl:
            'openingSourceUrl' in body
              ? body.openingSourceUrl || null
              : existing.openingSourceUrl,
          applicationStatus: body.applicationStatus ?? existing.applicationStatus,
          resumeVersion:
            'resumeVersion' in body ? body.resumeVersion || null : existing.resumeVersion,
          pitchAngle: 'pitchAngle' in body ? body.pitchAngle || null : existing.pitchAngle,
          isPrimary: body.isPrimary !== undefined ? Boolean(body.isPrimary) : existing.isPrimary,
          notes: 'notes' in body ? body.notes || null : existing.notes,
        },
      });

      if (job.isPrimary) {
        await tx.company.update({
          where: { id },
          data: {
            internshipRoleTitle: job.roleTitle,
            jobUrl: job.jobUrl,
            jobLocation: job.jobLocation,
            workMode: job.workMode,
            ...(job.indiaApplicantEligibility
              ? { indiaApplicantEligibility: job.indiaApplicantEligibility }
              : {}),
            internshipStatus: job.internshipStatus,
            applicationDeadline: job.applicationDeadline,
            openingLastVerifiedDate: job.openingLastVerifiedDate,
            openingSourceUrl: job.openingSourceUrl,
            ...(job.resumeVersion ? { resumeVersion: job.resumeVersion } : {}),
            ...(job.pitchAngle ? { pitchAngle: job.pitchAngle } : {}),
            lastUpdatedDate: getLocalDateString(),
          },
        });
      }

      return job;
    });

    return NextResponse.json({ job: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update job opening' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; jobId: string }> }
) {
  const { id, jobId } = await context.params;
  const existing = await prisma.jobOpening.findFirst({
    where: { id: jobId, companyId: id },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Job opening not found' }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.jobOpening.delete({ where: { id: jobId } });

    if (existing.isPrimary) {
      const nextJob = await tx.jobOpening.findFirst({
        where: { companyId: id },
        orderBy: { createdAt: 'asc' },
      });

      if (nextJob) {
        await tx.jobOpening.update({
          where: { id: nextJob.id },
          data: { isPrimary: true },
        });
        await tx.company.update({
          where: { id },
          data: {
            internshipRoleTitle: nextJob.roleTitle,
            jobUrl: nextJob.jobUrl,
            jobLocation: nextJob.jobLocation,
            workMode: nextJob.workMode,
            ...(nextJob.indiaApplicantEligibility
              ? { indiaApplicantEligibility: nextJob.indiaApplicantEligibility }
              : {}),
            internshipStatus: nextJob.internshipStatus,
            applicationDeadline: nextJob.applicationDeadline,
            openingLastVerifiedDate: nextJob.openingLastVerifiedDate,
            openingSourceUrl: nextJob.openingSourceUrl,
            lastUpdatedDate: getLocalDateString(),
          },
        });
      } else {
        await tx.company.update({
          where: { id },
          data: {
            internshipRoleTitle: null,
            jobUrl: null,
            jobLocation: null,
            workMode: null,
            applicationDeadline: null,
            openingLastVerifiedDate: null,
            openingSourceUrl: null,
            lastUpdatedDate: getLocalDateString(),
          },
        });
      }
    }
  });

  return NextResponse.json({ ok: true });
}

