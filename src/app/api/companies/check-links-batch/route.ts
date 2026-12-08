import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkPublicUrlHealth, type SingleLinkCheckResult } from '@/lib/linkHealth';

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const ids: string[] = Array.isArray(body.ids) ? body.ids.slice(0, 20) : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: 'No company IDs provided' }, { status: 400 });
    }

    const companies = await prisma.company.findMany({
      where: { id: { in: ids } },
    });

    const summary: Array<{ id: string; companyName: string; results: Record<string, SingleLinkCheckResult> }> = [];

    for (const company of companies) {
      const results: Record<string, SingleLinkCheckResult> = {};
      const checks: Array<{ key: string; url: string }> = [];
      if (company.websiteUrl) checks.push({ key: 'websiteUrl', url: company.websiteUrl });
      if (company.careersUrl) checks.push({ key: 'careersUrl', url: company.careersUrl });
      if (company.jobUrl) checks.push({ key: 'jobUrl', url: company.jobUrl });

      const resolved = await Promise.all(
        checks.map(async (c) => ({ key: c.key, res: await checkPublicUrlHealth(c.url) }))
      );
      for (const item of resolved) {
        results[item.key] = item.res;
      }

      await prisma.company.update({
        where: { id: company.id },
        data: {
          linkHealthJson: JSON.stringify(results),
          linksLastCheckedAt: new Date(),
        },
      });

      summary.push({ id: company.id, companyName: company.companyName, results });
    }

    return NextResponse.json({ checkedCount: summary.length, summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Batch link check failed' },
      { status: 500 }
    );
  }
}

