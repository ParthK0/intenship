import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { CATEGORY_DEFINITIONS } from '@/lib/constants';
import { diffCalendarDays, isValidIsoDate } from '@/lib/dates';

const POSITIVE_OR_INFO_REPLY = new Set([
  'Positive reply',
  'Request for more information',
  'Redirected to another contact',
]);

export async function GET() {
  const companies = await prisma.company.findMany({
    include: {
      activities: { orderBy: { activityDate: 'asc' } },
      jobOpenings: true,
    },
  });

  const totalCompanies = companies.length;
  let contacted = 0;
  let replied = 0;
  let positiveReplies = 0;
  let interviewsOrAssessments = 0;
  let opportunitiesFound = 0;
  const replyDaysSamples: number[] = [];

  const categoryStats = new Map<
    string,
    { code: string; name: string; total: number; contacted: number; replied: number; interviews: number }
  >();
  for (const cat of CATEGORY_DEFINITIONS) {
    categoryStats.set(cat.code, {
      code: cat.code,
      name: cat.shortName,
      total: 0,
      contacted: 0,
      replied: 0,
      interviews: 0,
    });
  }

  const channelStats = new Map<
    string,
    { channel: string; sent: number; positiveReplies: number }
  >();
  const openingTypeStats = {
    openRole: { label: 'Active Opening (Open)', total: 0, contacted: 0, replied: 0 },
    coldOutreach: { label: 'Cold Outreach (No opening found)', total: 0, contacted: 0, replied: 0 },
  };
  const resumeStats = new Map<
    string,
    { label: string; companies: number; contacted: number; replied: number; interviews: number }
  >();
  const pitchStats = new Map<
    string,
    { label: string; companies: number; contacted: number; replied: number; interviews: number }
  >();

  for (const c of companies) {
    const isContacted =
      c.outreachStatus === 'Email sent' ||
      c.outreachStatus === 'LinkedIn message sent' ||
      c.outreachStatus === 'Replied' ||
      c.outreachStatus === 'Move on' ||
      c.outreachStatus === 'Closed' ||
      Boolean(c.firstContactDate);

    const isReplied =
      c.outreachStatus === 'Replied' ||
      c.followUpStatus === 'Reply received - stop' ||
      c.activities.some((a) => a.activityType === 'Reply received');

    const isInterview =
      c.outcome === 'Interview' ||
      c.outcome === 'Assessment' ||
      c.outcome === 'Opportunity found';

    if (isContacted) contacted++;
    if (isReplied) replied++;
    if (
      c.activities.some((a) => a.replyStatus && POSITIVE_OR_INFO_REPLY.has(a.replyStatus))
    ) {
      positiveReplies++;
    }
    if (isInterview) interviewsOrAssessments++;
    if (c.outcome === 'Opportunity found') opportunitiesFound++;

    // Time to first reply
    if (c.firstContactDate && isValidIsoDate(c.firstContactDate)) {
      const replyAct = c.activities.find(
        (a) =>
          (a.activityType === 'Reply received' ||
            (a.replyStatus && POSITIVE_OR_INFO_REPLY.has(a.replyStatus))) &&
          a.activityDate &&
          isValidIsoDate(a.activityDate)
      );
      if (replyAct?.activityDate) {
        const d = diffCalendarDays(c.firstContactDate, replyAct.activityDate);
        if (d >= 0) replyDaysSamples.push(d);
      }
    }

    const catEntry = categoryStats.get(c.categoryCode);
    if (catEntry) {
      catEntry.total++;
      if (isContacted) catEntry.contacted++;
      if (isReplied) catEntry.replied++;
      if (isInterview) catEntry.interviews++;
    }

    if (c.internshipStatus === 'Open') {
      openingTypeStats.openRole.total++;
      if (isContacted) openingTypeStats.openRole.contacted++;
      if (isReplied) openingTypeStats.openRole.replied++;
    } else if (c.internshipStatus === 'No internship opening found') {
      openingTypeStats.coldOutreach.total++;
      if (isContacted) openingTypeStats.coldOutreach.contacted++;
      if (isReplied) openingTypeStats.coldOutreach.replied++;
    }

    // Channel breakdown from activities
    for (const a of c.activities) {
      const ch = a.channel || 'Unspecified';
      if (
        a.activityType === 'Initial email sent' ||
        a.activityType === 'LinkedIn message sent' ||
        a.activityType === 'Follow-up 1 sent' ||
        a.activityType === 'Follow-up 2 sent'
      ) {
        const entry = channelStats.get(ch) ?? { channel: ch, sent: 0, positiveReplies: 0 };
        entry.sent++;
        channelStats.set(ch, entry);
      }
      if (
        a.activityType === 'Reply received' ||
        (a.replyStatus && POSITIVE_OR_INFO_REPLY.has(a.replyStatus))
      ) {
        const entry = channelStats.get(ch) ?? { channel: ch, sent: 0, positiveReplies: 0 };
        entry.positiveReplies++;
        channelStats.set(ch, entry);
      }
    }

    // Tailored Resume Version & Pitch Angle performance
    const rVer = (c.resumeVersion || '').trim();
    if (rVer) {
      const entry = resumeStats.get(rVer) ?? {
        label: rVer,
        companies: 0,
        contacted: 0,
        replied: 0,
        interviews: 0,
      };
      entry.companies++;
      if (isContacted) entry.contacted++;
      if (isReplied) entry.replied++;
      if (isInterview) entry.interviews++;
      resumeStats.set(rVer, entry);
    }

    const pAngle = (c.pitchAngle || '').trim();
    if (pAngle) {
      const entry = pitchStats.get(pAngle) ?? {
        label: pAngle,
        companies: 0,
        contacted: 0,
        replied: 0,
        interviews: 0,
      };
      entry.companies++;
      if (isContacted) entry.contacted++;
      if (isReplied) entry.replied++;
      if (isInterview) entry.interviews++;
      pitchStats.set(pAngle, entry);
    }
  }

  const avgDaysToReply =
    replyDaysSamples.length > 0
      ? Number(
          (
            replyDaysSamples.reduce((a, b) => a + b, 0) / replyDaysSamples.length
          ).toFixed(1)
        )
      : null;

  return NextResponse.json({
    funnel: {
      totalCompanies,
      contacted,
      replied,
      positiveReplies,
      interviewsOrAssessments,
      opportunitiesFound,
      replyRatePct: contacted > 0 ? Math.round((replied / contacted) * 100) : 0,
      avgDaysToReply,
    },
    byCategory: Array.from(categoryStats.values()),
    byChannel: Array.from(channelStats.values()).sort((a, b) => b.sent - a.sent),
    byOpeningType: [openingTypeStats.openRole, openingTypeStats.coldOutreach],
    byResumeVersion: Array.from(resumeStats.values()).sort(
      (a, b) => b.companies - a.companies
    ),
    byPitchAngle: Array.from(pitchStats.values()).sort(
      (a, b) => b.companies - a.companies
    ),
  });
}

