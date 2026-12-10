import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { buildImportPreview } from '@/lib/importer';
import {
  DbCompanyField,
  EXCEL_TO_DB_COMPANY_FIELD,
  OUTREACH_HISTORY_PROTECTED_FIELDS,
} from '@/lib/companyFields';
import { COMPANIES_IMPORT_HEADERS } from '@/lib/constants';
import { getLocalDateString, isValidIsoDate } from '@/lib/dates';
import { computeFollowUpState } from '@/lib/followup';

const REPLY_STOP_STATUSES = new Set([
  'Positive reply',
  'Negative reply',
  'Request for more information',
  'Redirected to another contact',
]);

export const maxDuration = 30;

export type DuplicateResolutionAction =
  | 'skip'
  | 'update_preserve_manual'
  | 'overwrite_all'
  | 'create_new'
  | 'add_job_opening';

function generateRecordId(seqHint: number): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CMP-${Date.now().toString(36).toUpperCase()}-${String(seqHint).padStart(3, '0')}-${rand}`;
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Please upload an .xlsx file.' }, { status: 400 });
    }

    const companiesSheet = formData.get('companiesSheet')
      ? String(formData.get('companiesSheet'))
      : null;
    const activitiesSheet = formData.get('activitiesSheet')
      ? String(formData.get('activitiesSheet'))
      : null;

    let resolutions: Record<string, DuplicateResolutionAction> = {};
    const resRaw = formData.get('resolutions');
    if (resRaw) {
      try {
        resolutions = JSON.parse(String(resRaw));
      } catch {
        resolutions = {};
      }
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const [existingCompanies, existingActivities] = await Promise.all([
      prisma.company.findMany(),
      prisma.followUpActivity.findMany({ select: { activityId: true } }),
    ]);

    const existingMap = new Map(existingCompanies.map((c) => [c.id, c]));
    const existingActivityIds = new Set(existingActivities.map((a) => a.activityId));

    const rawToday = formData.get('today') ? String(formData.get('today')) : '';
    const today = isValidIsoDate(rawToday) ? rawToday : getLocalDateString();

    const preview = buildImportPreview(buffer, {
      companiesSheet: companiesSheet || undefined,
      activitiesSheet: activitiesSheet || undefined,
      existingCompanies,
      existingActivityIds,
      today,
    });

    const result = await prisma.$transaction(async (tx) => {
      const batch = await tx.importBatch.create({
        data: {
          filename: file.name,
          companiesSheet: preview.companiesSheet,
          activitiesSheet: preview.activitiesSheet,
          totalRows: preview.totalCompanyRows,
          invalidCount: preview.invalidRows.length,
          errorsJson: JSON.stringify(preview.invalidRows),
        },
      });

      let importedCount = 0;
      let updatedCount = 0;
      let skippedCount = preview.invalidRows.length;
      let activitiesImportedCount = 0;

      // Track newly created recordIds & names for linking Follow_Up_Log rows in the same batch
      const recordIdToCompany = new Map<string, { id: string; recordId: string; companyName: string }>();
      const normNameToCompany = new Map<string, { id: string; recordId: string; companyName: string }>();

      for (const c of existingCompanies) {
        recordIdToCompany.set(c.recordId.toLowerCase(), {
          id: c.id,
          recordId: c.recordId,
          companyName: c.companyName,
        });
        normNameToCompany.set(c.normalizedName, {
          id: c.id,
          recordId: c.recordId,
          companyName: c.companyName,
        });
      }

      // 1. Insert new valid companies
      let seq = 1;
      for (const row of preview.validNewCompanies) {
        const d = row.data;
        const recordId = d.recordId || generateRecordId(seq++);
        const created = await tx.company.create({
          data: {
            recordId,
            dateAdded: d.dateAdded ?? today,
            companyName: d.companyName!,
            websiteUrl: d.websiteUrl,
            careersUrl: d.careersUrl,
            companyLinkedInUrl: d.companyLinkedInUrl,
            categoryCode: d.categoryCode || 'REVIEW_REQUIRED',
            country: d.country,
            cityOrRegion: d.cityOrRegion,
            employeeBand: d.employeeBand,
            employeeCountEstimate: d.employeeCountEstimate,
            headcountSourceUrl: d.headcountSourceUrl,
            industry: d.industry,
            productOrServiceDesc: d.productOrServiceDesc,
            relevantTeamsOrRoles: d.relevantTeamsOrRoles,
            techStackOrTools: d.techStackOrTools,
            whyCompanyFitsProfile: d.whyCompanyFitsProfile,
            internshipStatus: d.internshipStatus || 'Not checked',
            internshipRoleTitle: d.internshipRoleTitle,
            jobUrl: d.jobUrl,
            jobLocation: d.jobLocation,
            workMode: d.workMode,
            indiaApplicantEligibility: d.indiaApplicantEligibility,
            jobPostedDate: d.jobPostedDate,
            applicationDeadline: d.applicationDeadline,
            openingLastVerifiedDate: d.openingLastVerifiedDate,
            openingSourceUrl: d.openingSourceUrl,
            contactName: d.contactName,
            contactTitle: d.contactTitle,
            contactLinkedInUrl: d.contactLinkedInUrl,
            publicProfessionalEmail: d.publicProfessionalEmail,
            emailVerificationStatus: d.emailVerificationStatus,
            recommendedContactRole: d.recommendedContactRole,
            recommendedContactChannel: d.recommendedContactChannel,
            priority: d.priority || 'Medium',
            outreachStatus: d.outreachStatus || 'Not contacted',
            firstContactDate: d.firstContactDate,
            followUp1Due: d.followUp1Due,
            followUp1Status: d.followUp1Status || 'Not due',
            followUp2Due: d.followUp2Due,
            followUp2Status: d.followUp2Status || 'Not due',
            nextFollowUpDate: d.nextFollowUpDate,
            followUpStatus: d.followUpStatus || 'Not started',
            outcome: d.outcome || 'Pending',
            lastUpdatedDate: d.lastUpdatedDate ?? today,
            researchSourceUrl1: d.researchSourceUrl1,
            researchSourceUrl2: d.researchSourceUrl2,
            researchNotes: d.researchNotes,
            ownerNotes: d.ownerNotes,
            normalizedDomain: d.normalizedDomain,
            normalizedWebsiteUrl: d.normalizedWebsiteUrl,
            normalizedName: d.normalizedName,
            normalizedCountry: d.normalizedCountry,
            classificationReason: d.classificationReason,
            urlWarningsJson: JSON.stringify(d.urlWarnings),
            importBatchId: batch.id,
            importedAt: new Date(),
          },
        });
        importedCount++;
        recordIdToCompany.set(created.recordId.toLowerCase(), {
          id: created.id,
          recordId: created.recordId,
          companyName: created.companyName,
        });
        normNameToCompany.set(created.normalizedName, {
          id: created.id,
          recordId: created.recordId,
          companyName: created.companyName,
        });
      }

      // 2. Process duplicate rows according to user resolution
      for (const dup of preview.duplicates) {
        const action = resolutions[String(dup.rowNumber)] ?? dup.recommendedAction;
        if (action === 'skip') {
          skippedCount++;
          continue;
        }

        if (action === 'create_new') {
          const d = dup.incoming;
          const recordId =
            d.recordId && !recordIdToCompany.has(d.recordId.toLowerCase())
              ? d.recordId
              : generateRecordId(seq++);
          const created = await tx.company.create({
            data: {
              recordId,
              dateAdded: d.dateAdded ?? today,
              companyName: d.companyName!,
              websiteUrl: d.websiteUrl,
              careersUrl: d.careersUrl,
              companyLinkedInUrl: d.companyLinkedInUrl,
              categoryCode: d.categoryCode || 'REVIEW_REQUIRED',
              country: d.country,
              cityOrRegion: d.cityOrRegion,
              employeeBand: d.employeeBand,
              employeeCountEstimate: d.employeeCountEstimate,
              headcountSourceUrl: d.headcountSourceUrl,
              industry: d.industry,
              productOrServiceDesc: d.productOrServiceDesc,
              relevantTeamsOrRoles: d.relevantTeamsOrRoles,
              techStackOrTools: d.techStackOrTools,
              whyCompanyFitsProfile: d.whyCompanyFitsProfile,
              internshipStatus: d.internshipStatus || 'Not checked',
              internshipRoleTitle: d.internshipRoleTitle,
              jobUrl: d.jobUrl,
              jobLocation: d.jobLocation,
              workMode: d.workMode,
              indiaApplicantEligibility: d.indiaApplicantEligibility,
              jobPostedDate: d.jobPostedDate,
              applicationDeadline: d.applicationDeadline,
              openingLastVerifiedDate: d.openingLastVerifiedDate,
              openingSourceUrl: d.openingSourceUrl,
              contactName: d.contactName,
              contactTitle: d.contactTitle,
              contactLinkedInUrl: d.contactLinkedInUrl,
              publicProfessionalEmail: d.publicProfessionalEmail,
              emailVerificationStatus: d.emailVerificationStatus,
              recommendedContactRole: d.recommendedContactRole,
              recommendedContactChannel: d.recommendedContactChannel,
              priority: d.priority || 'Medium',
              outreachStatus: d.outreachStatus || 'Not contacted',
              firstContactDate: d.firstContactDate,
              followUp1Due: d.followUp1Due,
              followUp1Status: d.followUp1Status || 'Not due',
              followUp2Due: d.followUp2Due,
              followUp2Status: d.followUp2Status || 'Not due',
              nextFollowUpDate: d.nextFollowUpDate,
              followUpStatus: d.followUpStatus || 'Not started',
              outcome: d.outcome || 'Pending',
              lastUpdatedDate: d.lastUpdatedDate ?? today,
              researchSourceUrl1: d.researchSourceUrl1,
              researchSourceUrl2: d.researchSourceUrl2,
              researchNotes: d.researchNotes,
              ownerNotes: d.ownerNotes,
              normalizedDomain: d.normalizedDomain,
              normalizedWebsiteUrl: d.normalizedWebsiteUrl,
              normalizedName: d.normalizedName,
              normalizedCountry: d.normalizedCountry,
              classificationReason: d.classificationReason,
              urlWarningsJson: JSON.stringify(d.urlWarnings),
              importBatchId: batch.id,
              importedAt: new Date(),
            },
          });
          importedCount++;
          recordIdToCompany.set(created.recordId.toLowerCase(), {
            id: created.id,
            recordId: created.recordId,
            companyName: created.companyName,
          });
          continue;
        }

        // Update existing record or add new JobOpening
        const existing = existingMap.get(dup.existingCompanyId);
        if (!existing) {
          skippedCount++;
          continue;
        }

        if (action === 'add_job_opening') {
          const d = dup.incoming;
          if (d.internshipRoleTitle || d.jobUrl) {
            const existingJobCount = await tx.jobOpening.count({
              where: { companyId: existing.id },
            });
            if (existingJobCount === 0 && (existing.internshipRoleTitle || existing.jobUrl)) {
              await tx.jobOpening.create({
                data: {
                  companyId: existing.id,
                  roleTitle: existing.internshipRoleTitle || 'Primary Role',
                  jobUrl: existing.jobUrl,
                  jobLocation: existing.jobLocation,
                  workMode: existing.workMode,
                  indiaApplicantEligibility: existing.indiaApplicantEligibility,
                  internshipStatus: existing.internshipStatus || 'Open',
                  jobPostedDate: existing.jobPostedDate,
                  applicationDeadline: existing.applicationDeadline,
                  openingLastVerifiedDate: existing.openingLastVerifiedDate,
                  openingSourceUrl: existing.openingSourceUrl,
                  applicationStatus: 'Not applied',
                  resumeVersion: existing.resumeVersion,
                  pitchAngle: existing.pitchAngle,
                  isPrimary: true,
                },
              });
            }
            await tx.jobOpening.create({
              data: {
                companyId: existing.id,
                roleTitle: d.internshipRoleTitle || 'Internship Role',
                jobUrl: d.jobUrl,
                jobLocation: d.jobLocation,
                workMode: d.workMode,
                indiaApplicantEligibility: d.indiaApplicantEligibility,
                internshipStatus: d.internshipStatus || 'Open',
                jobPostedDate: d.jobPostedDate,
                applicationDeadline: d.applicationDeadline,
                openingLastVerifiedDate: d.openingLastVerifiedDate,
                openingSourceUrl: d.openingSourceUrl,
                applicationStatus: 'Not applied',
                isPrimary: false,
                notes: d.researchNotes,
              },
            });
            updatedCount++;
          } else {
            skippedCount++;
          }
          continue;
        }

        let manuallyEditedSet = new Set<string>();
        try {
          manuallyEditedSet = new Set(JSON.parse(existing.manuallyEditedFields || '[]'));
        } catch {
          manuallyEditedSet = new Set();
        }

        const updatePayload: Record<string, unknown> = {};
        const changeEntries: Array<{
          companyId: string;
          field: string;
          oldValue: string | null;
          newValue: string | null;
          source: string;
        }> = [];

        for (const header of COMPANIES_IMPORT_HEADERS) {
          const dbField = EXCEL_TO_DB_COMPANY_FIELD[header] as DbCompanyField;
          if (dbField === 'recordId') continue;

          const incomingVal = dup.incoming[dbField];
          if (incomingVal === null || incomingVal === undefined || incomingVal === '') {
            continue;
          }

          if (action === 'update_preserve_manual') {
            if (manuallyEditedSet.has(dbField)) continue;
            if (OUTREACH_HISTORY_PROTECTED_FIELDS.includes(dbField) && existing.outreachStatus !== 'Not contacted') {
              continue;
            }
          }

          const existingVal = existing[dbField] as string | null;
          if ((existingVal ?? '') !== incomingVal) {
            updatePayload[dbField] = incomingVal;
            changeEntries.push({
              companyId: existing.id,
              field: dbField,
              oldValue: existingVal,
              newValue: incomingVal,
              source: 'import',
            });
          }
        }

        if (Object.keys(updatePayload).length > 0) {
          updatePayload.importBatchId = batch.id;
          updatePayload.lastUpdatedDate = today;
          if (dup.incoming.normalizedDomain) {
            updatePayload.normalizedDomain = dup.incoming.normalizedDomain;
          }
          if (dup.incoming.normalizedWebsiteUrl) {
            updatePayload.normalizedWebsiteUrl = dup.incoming.normalizedWebsiteUrl;
          }
          await tx.company.update({
            where: { id: existing.id },
            data: updatePayload,
          });
          if (changeEntries.length > 0) {
            await tx.companyChangeLog.createMany({ data: changeEntries });
          }
          updatedCount++;
        } else {
          skippedCount++;
        }
      }

      // 3. Import Follow_Up_Log append-only activities (skipping already-existing Activity_IDs)
      const affectedCompanyIds = new Set<string>();
      for (const act of preview.validActivities) {
        if (act.isDuplicateActivity) continue;

        const targetCompany =
          (act.recordId && recordIdToCompany.get(act.recordId.toLowerCase())) ||
          normNameToCompany.get(act.companyName.trim().toLowerCase().replace(/\s+/g, ' ')) ||
          Array.from(normNameToCompany.values()).find(
            (c) => c.companyName.toLowerCase() === act.companyName.toLowerCase()
          );

        if (!targetCompany) continue;

        await tx.followUpActivity.create({
          data: {
            activityId: act.activityId,
            companyId: targetCompany.id,
            recordId: targetCompany.recordId,
            companyName: targetCompany.companyName,
            activityDate: act.activityDate,
            activityType: act.activityType,
            channel: act.channel,
            contactName: act.contactName,
            contactRole: act.contactRole,
            contactDetail: act.contactDetail,
            subjectOrMessageRef: act.subjectOrMessageRef,
            activitySummary: act.activitySummary,
            replyStatus: act.replyStatus,
            nextAction: act.nextAction,
            nextFollowUpDate: act.nextFollowUpDate,
            outcome: act.outcome,
            proofOrThreadUrl: act.proofOrThreadUrl,
            notes: act.notes,
            importBatchId: batch.id,
          },
        });
        activitiesImportedCount++;
        affectedCompanyIds.add(targetCompany.id);
      }

      // Re-sync follow-up state for companies that received new Follow_Up_Log rows
      for (const compId of affectedCompanyIds) {
        const comp = await tx.company.findUnique({
          where: { id: compId },
          include: {
            activities: { orderBy: [{ activityDate: 'asc' }, { createdAt: 'asc' }] },
          },
        });
        if (!comp) continue;

        let outreachStatus = comp.outreachStatus;
        let firstContactDate = comp.firstContactDate;
        let followUp1Due = comp.followUp1Due;
        let followUp1Status = comp.followUp1Status;
        let followUp2Due = comp.followUp2Due;
        let followUp2Status = comp.followUp2Status;
        let followUpStatus = comp.followUpStatus;
        let outcome = comp.outcome;
        let followUp2SentDate: string | null = null;

        for (const a of comp.activities) {
          if (a.activityType === 'Initial email sent') {
            if (outreachStatus === 'Not contacted' || outreachStatus === 'Researching contact' || outreachStatus === 'Ready to contact') {
              outreachStatus = 'Email sent';
            }
            if (!firstContactDate && a.activityDate) firstContactDate = a.activityDate;
          } else if (a.activityType === 'LinkedIn message sent') {
            if (outreachStatus === 'Not contacted' || outreachStatus === 'Researching contact' || outreachStatus === 'Ready to contact') {
              outreachStatus = 'LinkedIn message sent';
            }
            if (!firstContactDate && a.activityDate) firstContactDate = a.activityDate;
          } else if (a.activityType === 'Follow-up 1 sent') {
            followUp1Status = 'Sent';
            if (!firstContactDate && a.activityDate) firstContactDate = a.activityDate;
          } else if (a.activityType === 'Follow-up 2 sent') {
            followUp2Status = 'Sent';
            if (a.activityDate) followUp2SentDate = a.activityDate;
          }

          if (a.activityType === 'Reply received' || (a.replyStatus && REPLY_STOP_STATUSES.has(a.replyStatus))) {
            outreachStatus = 'Replied';
            followUpStatus = 'Reply received - stop';
          }
          if (a.outcome && a.outcome !== 'Pending') {
            outcome = a.outcome;
          }
          if (a.nextFollowUpDate && followUpStatus !== 'Reply received - stop') {
            if (followUp1Status !== 'Sent' && followUp1Status !== 'Skipped' && followUp1Status !== 'Cancelled') {
              followUp1Due = a.nextFollowUpDate;
            } else if (followUp2Status !== 'Sent' && followUp2Status !== 'Skipped' && followUp2Status !== 'Cancelled') {
              followUp2Due = a.nextFollowUpDate;
            }
          }
        }

        const computed = computeFollowUpState({
          outreachStatus,
          firstContactDate,
          followUp1Due,
          followUp1Status,
          followUp2Due,
          followUp2Status,
          nextFollowUpDate: comp.nextFollowUpDate,
          followUpStatus,
          outcome,
          followUp2SentDate,
          today,
        });

        await tx.company.update({
          where: { id: comp.id },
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
        });
      }

      const finalizedBatch = await tx.importBatch.update({
        where: { id: batch.id },
        data: {
          importedCount,
          updatedCount,
          skippedCount,
          activitiesImportedCount,
          summaryJson: JSON.stringify({
            blankRowsIgnored: preview.blankRowsIgnored,
            duplicateActivitiesSkipped: preview.duplicateActivityCount,
          }),
        },
      });

      return finalizedBatch;
    }, { maxWait: 10000, timeout: 25000 });

    return NextResponse.json({ batch: result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to confirm import' },
      { status: 500 }
    );
  }
}

