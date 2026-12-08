import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { CATEGORY_DEFINITIONS } from '@/lib/constants';
import { getLocalDateString } from '@/lib/dates';
import { computeFollowUpState } from '@/lib/followup';

export async function GET(req: NextRequest) {
  const today = req.nextUrl.searchParams.get('today') || getLocalDateString();

  const [companies, recentBatches] = await Promise.all([
    prisma.company.findMany({
      include: {
        activities: {
          orderBy: { activityDate: 'desc' },
          take: 10,
        },
      },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.importBatch.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  let activeOpenings = 0;
  let coldOutreachProspects = 0;
  let notContactedOrReady = 0;
  let contacted = 0;
  let repliesReceived = 0;
  let followUpsDueToday = 0;
  let overdueFollowUps = 0;
  let noResponseMoveOn = 0;
  let reviewRequiredCount = 0;

  const byCategory: Record<string, number> = {};
  for (const cat of CATEGORY_DEFINITIONS) {
    byCategory[cat.code] = 0;
  }

  const byCountry: Record<string, number> = {};
  const byInternshipStatus: Record<string, number> = {};
  const byOutreachStatus: Record<string, number> = {};

  const dueTodayList: Array<typeof companies[number] & { daysOverdue: number; moveOnSuggested: boolean }> = [];
  const overdueList: Array<typeof companies[number] & { daysOverdue: number; moveOnSuggested: boolean }> = [];
  const moveOnSuggestedList: Array<typeof companies[number] & { moveOnEligibleDate: string | null }> = [];

  for (const c of companies) {
    byCategory[c.categoryCode] = (byCategory[c.categoryCode] ?? 0) + 1;
    if (c.categoryCode === 'REVIEW_REQUIRED') reviewRequiredCount++;

    const countryKey = (c.country ?? 'Unknown').trim() || 'Unknown';
    byCountry[countryKey] = (byCountry[countryKey] ?? 0) + 1;

    byInternshipStatus[c.internshipStatus] = (byInternshipStatus[c.internshipStatus] ?? 0) + 1;
    byOutreachStatus[c.outreachStatus] = (byOutreachStatus[c.outreachStatus] ?? 0) + 1;

    if (c.internshipStatus === 'Open') activeOpenings++;
    if (c.internshipStatus === 'No internship opening found') coldOutreachProspects++;

    if (
      c.outreachStatus === 'Not contacted' ||
      c.outreachStatus === 'Researching contact' ||
      c.outreachStatus === 'Ready to contact'
    ) {
      notContactedOrReady++;
    }
    if (
      c.outreachStatus === 'Email sent' ||
      c.outreachStatus === 'LinkedIn message sent'
    ) {
      contacted++;
    }
    if (c.outreachStatus === 'Replied' || c.followUpStatus === 'Reply received - stop') {
      repliesReceived++;
    }
    if (
      c.outreachStatus === 'Move on' ||
      c.outcome === 'No response - move on' ||
      c.followUpStatus === 'No response - move on'
    ) {
      noResponseMoveOn++;
    }

    const fu2SentAct = c.activities.find((a) => a.activityType === 'Follow-up 2 sent');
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
      followUp2SentDate: fu2SentAct?.activityDate ?? null,
      today,
    });

    if (computed.isDueToday) {
      followUpsDueToday++;
      dueTodayList.push({ ...c, daysOverdue: 0, moveOnSuggested: computed.moveOnSuggested });
    }
    if (computed.isOverdue) {
      overdueFollowUps++;
      overdueList.push({
        ...c,
        daysOverdue: computed.daysOverdue,
        moveOnSuggested: computed.moveOnSuggested,
      });
    }
    if (computed.moveOnSuggested) {
      moveOnSuggestedList.push({
        ...c,
        moveOnEligibleDate: computed.moveOnEligibleDate,
      });
    }
  }

  overdueList.sort((a, b) => b.daysOverdue - a.daysOverdue);

  return NextResponse.json({
    today,
    kpis: {
      totalCompanies: companies.length,
      activeOpenings,
      coldOutreachProspects,
      notContactedOrReady,
      contacted,
      repliesReceived,
      followUpsDueToday,
      overdueFollowUps,
      noResponseMoveOn,
      reviewRequiredCount,
      moveOnSuggestedCount: moveOnSuggestedList.length,
    },
    breakdowns: {
      byCategory: CATEGORY_DEFINITIONS.map((cat) => ({
        code: cat.code,
        name: cat.name,
        shortName: cat.shortName,
        count: byCategory[cat.code] ?? 0,
      })),
      byCountry: Object.entries(byCountry)
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count),
      byInternshipStatus: Object.entries(byInternshipStatus).map(([label, count]) => ({
        label,
        count,
      })),
      byOutreachStatus: Object.entries(byOutreachStatus).map(([label, count]) => ({
        label,
        count,
      })),
    },
    dueTodayList,
    overdueList,
    moveOnSuggestedList,
    recentBatches,
  });
}

