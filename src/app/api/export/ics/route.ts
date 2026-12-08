import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { buildIcsCalendar, type CalendarEventInput } from '@/lib/ics';
import { computeFollowUpState } from '@/lib/followup';
import { getLocalDateString, isValidIsoDate } from '@/lib/dates';

export async function GET(req: NextRequest) {
  const scope = (req.nextUrl.searchParams.get('scope') || 'all').toLowerCase();
  const today = req.nextUrl.searchParams.get('today') || getLocalDateString();

  const companies = await prisma.company.findMany({
    include: {
      activities: { orderBy: { activityDate: 'desc' } },
      jobOpenings: true,
    },
  });

  const events: CalendarEventInput[] = [];

  for (const c of companies) {
    if (scope === 'all' || scope === 'followups') {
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

      const isStopped =
        fu.followUpStatus === 'Reply received - stop' ||
        fu.followUpStatus === 'No response - move on' ||
        fu.followUpStatus === 'Closed';

      if (!isStopped) {
        if (
          fu.followUp1Due &&
          isValidIsoDate(fu.followUp1Due) &&
          fu.followUp1Status !== 'Sent' &&
          fu.followUp1Status !== 'Skipped' &&
          fu.followUp1Status !== 'Cancelled'
        ) {
          events.push({
            uid: `fu1-${c.id}@internship-crm`,
            date: fu.followUp1Due,
            summary: `Follow-up 1: ${c.companyName}`,
            description: `Manual Follow-up 1 due for ${c.companyName} (${c.categoryCode}). Contact: ${c.contactName || c.recommendedContactRole || 'See CRM'}.`,
            url: c.websiteUrl,
          });
        }
        if (
          fu.followUp2Due &&
          isValidIsoDate(fu.followUp2Due) &&
          fu.followUp2Status !== 'Sent' &&
          fu.followUp2Status !== 'Skipped' &&
          fu.followUp2Status !== 'Cancelled'
        ) {
          events.push({
            uid: `fu2-${c.id}@internship-crm`,
            date: fu.followUp2Due,
            summary: `Follow-up 2: ${c.companyName}`,
            description: `Manual Follow-up 2 due for ${c.companyName} (${c.categoryCode}). Contact: ${c.contactName || c.recommendedContactRole || 'See CRM'}.`,
            url: c.websiteUrl,
          });
        }
      }
    }

    if (scope === 'all' || scope === 'deadlines') {
      if (c.applicationDeadline && isValidIsoDate(c.applicationDeadline)) {
        events.push({
          uid: `deadline-${c.id}@internship-crm`,
          date: c.applicationDeadline,
          summary: `Deadline: ${c.companyName}${c.internshipRoleTitle ? ` — ${c.internshipRoleTitle}` : ''}`,
          description: `Application deadline for ${c.companyName}. Role: ${c.internshipRoleTitle || 'Internship'}.`,
          url: c.jobUrl || c.careersUrl || c.websiteUrl,
        });
      }

      for (const job of c.jobOpenings) {
        if (
          job.applicationDeadline &&
          isValidIsoDate(job.applicationDeadline) &&
          job.applicationDeadline !== c.applicationDeadline
        ) {
          events.push({
            uid: `job-deadline-${job.id}@internship-crm`,
            date: job.applicationDeadline,
            summary: `Deadline: ${c.companyName} — ${job.roleTitle}`,
            description: `Application deadline for ${job.roleTitle} at ${c.companyName}.`,
            url: job.jobUrl || c.careersUrl || c.websiteUrl,
          });
        }
      }
    }
  }

  const ics = buildIcsCalendar(events);
  return new NextResponse(ics, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="internship-crm-${scope}-${today}.ics"`,
    },
  });
}

