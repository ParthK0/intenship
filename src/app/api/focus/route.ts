import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { addCalendarDays, diffCalendarDays, getLocalDateString, isValidIsoDate } from '@/lib/dates';
import { computeFollowUpState } from '@/lib/followup';

export async function GET(req: NextRequest) {
  const today = req.nextUrl.searchParams.get('today') || getLocalDateString();
  const horizon = addCalendarDays(today, 7);

  const companies = await prisma.company.findMany({
    include: {
      activities: { orderBy: { activityDate: 'desc' } },
      jobOpenings: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }] },
    },
    orderBy: [{ priority: 'asc' }, { updatedAt: 'desc' }],
  });

  const overdueList: Array<typeof companies[number] & { daysOverdue: number }> = [];
  const dueTodayList: typeof companies = [];
  const moveOnSuggestedList: Array<typeof companies[number] & { moveOnEligibleDate: string | null }> = [];
  const reviewRequiredList: typeof companies = [];
  const highPriorityReadyList: typeof companies = [];
  const upcomingDeadlines: Array<{
    companyId: string;
    companyName: string;
    categoryCode: string;
    jobId?: string;
    roleTitle: string;
    deadline: string;
    daysLeft: number;
    jobUrl: string | null;
    applicationStatus?: string;
  }> = [];

  for (const c of companies) {
    const fu2Act = c.activities.find((a) => a.activityType === 'Follow-up 2 sent');
    const fu = computeFollowUpState({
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

    if (fu.isOverdue) {
      overdueList.push({ ...c, daysOverdue: fu.daysOverdue });
    } else if (fu.isDueToday) {
      dueTodayList.push(c);
    }

    if (fu.moveOnSuggested) {
      moveOnSuggestedList.push({ ...c, moveOnEligibleDate: fu.moveOnEligibleDate });
    }

    if (c.categoryCode === 'REVIEW_REQUIRED') {
      reviewRequiredList.push(c);
    }

    if (
      c.priority === 'High' &&
      (c.outreachStatus === 'Ready to contact' || c.outreachStatus === 'Not contacted')
    ) {
      highPriorityReadyList.push(c);
    }

    // Deadlines from company + jobOpenings
    const seenJobDeadlines = new Set<string>();
    for (const job of c.jobOpenings) {
      if (
        job.applicationDeadline &&
        isValidIsoDate(job.applicationDeadline) &&
        job.applicationDeadline >= today &&
        job.applicationDeadline <= horizon &&
        job.applicationStatus !== 'Closed'
      ) {
        seenJobDeadlines.add(`${job.roleTitle}::${job.applicationDeadline}`);
        upcomingDeadlines.push({
          companyId: c.id,
          companyName: c.companyName,
          categoryCode: c.categoryCode,
          jobId: job.id,
          roleTitle: job.roleTitle,
          deadline: job.applicationDeadline,
          daysLeft: diffCalendarDays(today, job.applicationDeadline),
          jobUrl: job.jobUrl || c.careersUrl || c.websiteUrl,
          applicationStatus: job.applicationStatus,
        });
      }
    }

    if (
      c.applicationDeadline &&
      isValidIsoDate(c.applicationDeadline) &&
      c.applicationDeadline >= today &&
      c.applicationDeadline <= horizon &&
      c.outreachStatus !== 'Closed' &&
      c.outreachStatus !== 'Move on'
    ) {
      const key = `${c.internshipRoleTitle || 'Internship'}::${c.applicationDeadline}`;
      if (!seenJobDeadlines.has(key)) {
        upcomingDeadlines.push({
          companyId: c.id,
          companyName: c.companyName,
          categoryCode: c.categoryCode,
          roleTitle: c.internshipRoleTitle || 'Internship opening',
          deadline: c.applicationDeadline,
          daysLeft: diffCalendarDays(today, c.applicationDeadline),
          jobUrl: c.jobUrl || c.careersUrl || c.websiteUrl,
        });
      }
    }
  }

  overdueList.sort((a, b) => b.daysOverdue - a.daysOverdue);
  upcomingDeadlines.sort((a, b) => a.deadline.localeCompare(b.deadline));

  return NextResponse.json({
    today,
    overdueList,
    dueTodayList,
    moveOnSuggestedList,
    upcomingDeadlines,
    reviewRequiredList,
    highPriorityReadyList,
  });
}

