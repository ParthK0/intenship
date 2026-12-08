import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getLocalDateString } from '@/lib/dates';
import { computeFollowUpState } from '@/lib/followup';
import { validateAndNormalizeUrl } from '@/lib/url';

const REPLY_STOP_STATUSES = new Set([
  'Positive reply',
  'Negative reply',
  'Request for more information',
  'Redirected to another contact',
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const today = body._today || getLocalDateString();

    const company = await prisma.company.findUnique({
      where: { id },
      include: { activities: true },
    });
    if (!company) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    if (body.proofOrThreadUrl) {
      const check = validateAndNormalizeUrl(body.proofOrThreadUrl);
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
    }

    const activityType = String(body.activityType ?? '').trim();
    if (!activityType) {
      return NextResponse.json({ error: 'Activity_Type is required' }, { status: 400 });
    }

    const activityDate = body.activityDate || today;
    const replyStatus = body.replyStatus || 'No reply yet';
    const activityId =
      body.activityId ||
      `ACT-${company.recordId}-${Date.now().toString(36).toUpperCase()}`;

    // Determine company state updates based on logged activity
    let outreachStatus = company.outreachStatus;
    let firstContactDate = company.firstContactDate;
    let followUp1Due = company.followUp1Due;
    let followUp1Status = company.followUp1Status;
    let followUp2Due = company.followUp2Due;
    let followUp2Status = company.followUp2Status;
    let followUpStatus = company.followUpStatus;
    let outcome = body.outcome || company.outcome;
    let followUp2SentDate =
      company.activities.find((a) => a.activityType === 'Follow-up 2 sent')
        ?.activityDate ?? null;

    if (activityType === 'Initial email sent') {
      outreachStatus = 'Email sent';
      if (!firstContactDate) firstContactDate = activityDate;
    } else if (activityType === 'LinkedIn message sent') {
      if (outreachStatus === 'Not contacted' || outreachStatus === 'Researching contact' || outreachStatus === 'Ready to contact') {
        outreachStatus = 'LinkedIn message sent';
      }
      if (!firstContactDate) firstContactDate = activityDate;
    } else if (activityType === 'Follow-up 1 sent') {
      followUp1Status = 'Sent';
      if (!firstContactDate) firstContactDate = activityDate;
    } else if (activityType === 'Follow-up 2 sent') {
      followUp2Status = 'Sent';
      followUp2SentDate = activityDate;
    }

    if (activityType === 'Reply received' || REPLY_STOP_STATUSES.has(replyStatus)) {
      outreachStatus = 'Replied';
      followUpStatus = 'Reply received - stop';
      if (followUp1Status === 'Due' || followUp1Status === 'Not due') {
        followUp1Status = followUp1Status === 'Due' ? 'Replied' : 'Cancelled';
      }
      if (followUp2Status === 'Due' || followUp2Status === 'Not due') {
        followUp2Status = followUp2Status === 'Due' ? 'Replied' : 'Cancelled';
      }
    }

    if (body.nextFollowUpDate && followUpStatus !== 'Reply received - stop') {
      // Allow manual override of next follow-up date when logged on activity
      if (followUp1Status !== 'Sent' && followUp1Status !== 'Skipped' && followUp1Status !== 'Cancelled') {
        followUp1Due = body.nextFollowUpDate;
      } else if (followUp2Status !== 'Sent' && followUp2Status !== 'Skipped' && followUp2Status !== 'Cancelled') {
        followUp2Due = body.nextFollowUpDate;
      }
    }

    const computed = computeFollowUpState({
      outreachStatus,
      firstContactDate,
      followUp1Due,
      followUp1Status,
      followUp2Due,
      followUp2Status,
      nextFollowUpDate: body.nextFollowUpDate || company.nextFollowUpDate,
      followUpStatus,
      outcome,
      followUp2SentDate,
      today,
    });

    const result = await prisma.$transaction(async (tx) => {
      const activity = await tx.followUpActivity.create({
        data: {
          activityId,
          companyId: company.id,
          recordId: company.recordId,
          companyName: company.companyName,
          activityDate,
          activityType,
          channel: body.channel || null,
          contactName: body.contactName || company.contactName || null,
          contactRole: body.contactRole || company.contactTitle || null,
          contactDetail: body.contactDetail || company.publicProfessionalEmail || null,
          subjectOrMessageRef: body.subjectOrMessageRef || null,
          activitySummary: body.activitySummary || null,
          replyStatus,
          nextAction: body.nextAction || null,
          nextFollowUpDate: computed.nextFollowUpDate,
          outcome,
          proofOrThreadUrl: body.proofOrThreadUrl || null,
          notes: body.notes || null,
          resumeVersion: body.resumeVersion || company.resumeVersion || null,
          pitchAngle: body.pitchAngle || company.pitchAngle || null,
        },
      });

      const updatedCompany = await tx.company.update({
        where: { id: company.id },
        data: {
          outreachStatus,
          firstContactDate: computed.firstContactDate,
          followUp1Due: computed.followUp1Due,
          followUp1Status: computed.followUp1Status,
          followUp2Due: computed.followUp2Due,
          followUp2Status: computed.followUp2Status,
          nextFollowUpDate: computed.nextFollowUpDate,
          followUpStatus: computed.followUpStatus,
          outcome,
          moveOnSuggested: computed.moveOnSuggested,
          lastUpdatedDate: today,
        },
        include: {
          activities: {
            orderBy: [{ activityDate: 'desc' }, { createdAt: 'desc' }],
          },
          changeLogs: {
            orderBy: { createdAt: 'desc' },
            take: 50,
          },
          jobOpenings: {
            orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
          },
        },
      });

      await tx.companyChangeLog.create({
        data: {
          companyId: company.id,
          field: 'activity_logged',
          oldValue: company.followUpStatus,
          newValue: `${activityType} (${replyStatus}) -> ${computed.followUpStatus}`,
          source: 'followup_automation',
        },
      });

      return { activity, updatedCompany };
    });

    return NextResponse.json(
      {
        activity: result.activity,
        company: {
          ...result.updatedCompany,
          computedFollowUp: computed,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to log activity' },
      { status: 500 }
    );
  }
}

