import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { CATEGORY_DEFINITIONS, SEVEN_CATEGORY_CODES } from '@/lib/constants';
import { getLocalDateString } from '@/lib/dates';
import type { DailyQuotaItem } from '@/lib/chatgptPrompt';

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get('date') || getLocalDateString();
  const targetPerCategory = 5;

  const allCompanies = await prisma.company.findMany({
    select: {
      companyName: true,
      normalizedDomain: true,
      categoryCode: true,
      dateAdded: true,
    },
  });

  const counts = new Map<string, number>();
  for (const c of allCompanies) {
    if (c.dateAdded === date) {
      counts.set(c.categoryCode, (counts.get(c.categoryCode) ?? 0) + 1);
    }
  }

  const quotas: DailyQuotaItem[] = SEVEN_CATEGORY_CODES.map((code) => {
    const meta = CATEGORY_DEFINITIONS.find((m) => m.code === code)!;
    const countToday = counts.get(code) ?? 0;
    return {
      code,
      name: meta.name,
      countToday,
      target: targetPerCategory,
      remaining: Math.max(0, targetPerCategory - countToday),
    };
  });

  const excludeList = allCompanies
    .map((c) => (c.normalizedDomain ? `${c.companyName} (${c.normalizedDomain})` : c.companyName))
    .sort();

  return NextResponse.json({
    date,
    quotas,
    totalAddedToday: quotas.reduce((sum, q) => sum + q.countToday, 0),
    totalTargetToday: SEVEN_CATEGORY_CODES.length * targetPerCategory,
    excludeCompanies: excludeList,
  });
}

