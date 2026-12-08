import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getLocalDateString } from '@/lib/dates';
import { computeFollowUpState } from '@/lib/followup';

const ALLOWED_BULK_FIELDS = [
  'categoryCode',
  'priority',
  'outreachStatus',
  'internshipStatus',
  'followUpStatus',
] as const;

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
    const updates = body.updates ?? {};
    const today = body._today || getLocalDateString();

    if (ids.length === 0) {
      return NextResponse.json({ error: 'Select at least one company' }, { status: 400 });
    }

    const companies = await prisma.company.findMany({
      where: { id: { in: ids } },
      include: { activities: true },
    });

    let updatedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const existing of companies) {
        const nextData: Record<string, unknown> = {};
        let editedSet = new Set<string>();
        try {
          editedSet = new Set(JSON.parse(existing.manuallyEditedFields || '[]'));
        } catch {
          editedSet = new Set();
        }

        const logs: Array<{
          companyId: string;
          field: string;
          oldValue: string | null;
          newValue: string | null;
          source: string;
        }> = [];

        for (const key of ALLOWED_BULK_FIELDS) {
          if (key in updates && updates[key]) {
            const val = String(updates[key]);
            if (existing[key] !== val) {
              nextData[key] = val;
              editedSet.add(key);
              logs.push({
                companyId: existing.id,
                field: key,
                oldValue: existing[key],
                newValue: val,
                source: 'manual',
              });
            }
          }
        }

        if (Object.keys(nextData).length === 0) continue;

        if ('categoryCode' in nextData) {
          nextData.classificationReason = `Bulk updated to ${nextData.categoryCode}`;
        }

        const nextOutreach = String(nextData.outreachStatus ?? existing.outreachStatus);
        let nextFirstContact = existing.firstContactDate;
        if (
          (nextOutreach === 'Email sent' || nextOutreach === 'LinkedIn message sent') &&
          !nextFirstContact
        ) {
          nextFirstContact = today;
          nextData.firstContactDate = today;
        }

        const fu2Act = existing.activities.find(
          (a) => a.activityType === 'Follow-up 2 sent'
        );
        const fu = computeFollowUpState({
          outreachStatus: nextOutreach,
          firstContactDate: nextFirstContact,
          followUp1Due: existing.followUp1Due,
          followUp1Status: existing.followUp1Status,
          followUp2Due: existing.followUp2Due,
          followUp2Status: existing.followUp2Status,
          nextFollowUpDate: existing.nextFollowUpDate,
          followUpStatus: String(nextData.followUpStatus ?? existing.followUpStatus),
          outcome: existing.outcome,
          followUp2SentDate: fu2Act?.activityDate ?? null,
          today,
        });

        nextData.firstContactDate = fu.firstContactDate;
        nextData.followUp1Due = fu.followUp1Due;
        nextData.followUp1Status = fu.followUp1Status;
        nextData.followUp2Due = fu.followUp2Due;
        nextData.followUp2Status = fu.followUp2Status;
        nextData.nextFollowUpDate = fu.nextFollowUpDate;
        nextData.followUpStatus = fu.followUpStatus;
        nextData.moveOnSuggested = fu.moveOnSuggested;
        nextData.lastUpdatedDate = today;
        nextData.manuallyEditedFields = JSON.stringify(Array.from(editedSet));

        await tx.company.update({
          where: { id: existing.id },
          data: nextData,
        });
        if (logs.length > 0) {
          await tx.companyChangeLog.createMany({ data: logs });
        }
        updatedCount++;
      }
    });

    return NextResponse.json({ ok: true, updatedCount });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Bulk update failed' },
      { status: 500 }
    );
  }
}

