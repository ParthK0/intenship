import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkPublicUrlHealth, type SingleLinkCheckResult } from '@/lib/linkHealth';

export const maxDuration = 30;

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const company = await prisma.company.findUnique({
    where: { id },
    include: { jobOpenings: true },
  });
  if (!company) {
    return NextResponse.json({ error: 'Company not found' }, { status: 404 });
  }

  const results: Record<string, SingleLinkCheckResult> = {};
  const jobsToCheck: Array<{ key: string; url: string; jobId?: string }> = [];

  if (company.websiteUrl) jobsToCheck.push({ key: 'websiteUrl', url: company.websiteUrl });
  if (company.careersUrl) jobsToCheck.push({ key: 'careersUrl', url: company.careersUrl });
  if (company.jobUrl) jobsToCheck.push({ key: 'jobUrl', url: company.jobUrl });

  for (const job of company.jobOpenings) {
    if (job.jobUrl) {
      jobsToCheck.push({ key: `job:${job.id}`, url: job.jobUrl, jobId: job.id });
    }
  }

  const checked = await Promise.all(
    jobsToCheck.map(async (item) => ({
      item,
      res: await checkPublicUrlHealth(item.url),
    }))
  );

  for (const { item, res } of checked) {
    results[item.key] = res;
    if (item.jobId) {
      await prisma.jobOpening.update({
        where: { id: item.jobId },
        data: { lastLinkStatus: `${res.status}: ${res.message}` },
      });
    }
  }

  const now = new Date();
  const updated = await prisma.company.update({
    where: { id },
    data: {
      linkHealthJson: JSON.stringify(results),
      linksLastCheckedAt: now,
    },
    include: {
      activities: { orderBy: [{ activityDate: 'desc' }, { createdAt: 'desc' }] },
      changeLogs: { orderBy: { createdAt: 'desc' }, take: 50 },
      jobOpenings: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }] },
    },
  });

  return NextResponse.json({
    results,
    company: updated,
  });
}

