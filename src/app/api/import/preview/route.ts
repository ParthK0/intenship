import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { buildImportPreview } from '@/lib/importer';
import { getLocalDateString, isValidIsoDate } from '@/lib/dates';

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Please upload an .xlsx file.' }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      return NextResponse.json(
        { error: 'Only .xlsx files are supported.' },
        { status: 400 }
      );
    }

    const companiesSheet = formData.get('companiesSheet')
      ? String(formData.get('companiesSheet'))
      : null;
    const activitiesSheet = formData.get('activitiesSheet')
      ? String(formData.get('activitiesSheet'))
      : null;
    const rawToday = formData.get('today') ? String(formData.get('today')) : '';
    const today = isValidIsoDate(rawToday) ? rawToday : getLocalDateString();

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const [existingCompanies, existingActivities] = await Promise.all([
      prisma.company.findMany(),
      prisma.followUpActivity.findMany({ select: { activityId: true } }),
    ]);

    const existingActivityIds = new Set(existingActivities.map((a) => a.activityId));
    const preview = buildImportPreview(buffer, {
      companiesSheet: companiesSheet || undefined,
      activitiesSheet: activitiesSheet || undefined,
      existingCompanies,
      existingActivityIds,
      today,
    });

    return NextResponse.json({
      filename: file.name,
      preview,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to parse workbook' },
      { status: 500 }
    );
  }
}

