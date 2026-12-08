import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { buildCompaniesCsv, buildExportWorkbook } from '@/lib/exporter';
import { getLocalDateString } from '@/lib/dates';

export const maxDuration = 30;

export async function GET(req: NextRequest) {
  const format = (req.nextUrl.searchParams.get('format') || 'xlsx').toLowerCase();
  const category = req.nextUrl.searchParams.get('category') || '';
  const idsParam = req.nextUrl.searchParams.get('ids') || '';
  const ids = idsParam
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const where =
    ids.length > 0
      ? { id: { in: ids } }
      : category && category !== 'ALL'
      ? { categoryCode: category }
      : {};
  const [companies, activities, jobOpenings] = await Promise.all([
    prisma.company.findMany({
      where,
      orderBy: [{ categoryCode: 'asc' }, { companyName: 'asc' }],
    }),
    prisma.followUpActivity.findMany({
      orderBy: [{ activityDate: 'desc' }, { createdAt: 'desc' }],
    }),
    prisma.jobOpening.findMany({
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    }),
  ]);

  const dateTag = getLocalDateString();

  if (format === 'csv') {
    const csv = buildCompaniesCsv(companies);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="internship-crm-companies-${dateTag}.csv"`,
      },
    });
  }

  const companyIds = new Set(companies.map((c) => c.id));
  const filteredActivities = activities.filter((a) => companyIds.has(a.companyId));
  const filteredJobs = jobOpenings.filter((j) => companyIds.has(j.companyId));
  const buf = buildExportWorkbook(companies, filteredActivities, filteredJobs);

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="internship-crm-backup-${dateTag}.xlsx"`,
    },
  });
}

