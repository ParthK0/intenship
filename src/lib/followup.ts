import { addCalendarDays, diffCalendarDays, getLocalDateString, isValidIsoDate } from './dates';

export interface FollowUpStateInput {
  outreachStatus: string;
  firstContactDate: string | null;
  followUp1Due: string | null;
  followUp1Status: string;
  followUp2Due: string | null;
  followUp2Status: string;
  nextFollowUpDate: string | null;
  followUpStatus: string;
  outcome: string;
  followUp2SentDate?: string | null;
  today?: string;
}

export interface ComputedFollowUpState {
  firstContactDate: string | null;
  followUp1Due: string | null;
  followUp1Status: string;
  followUp2Due: string | null;
  followUp2Status: string;
  nextFollowUpDate: string | null;
  followUpStatus: string;
  moveOnSuggested: boolean;
  moveOnEligibleDate: string | null;
  isDueToday: boolean;
  isOverdue: boolean;
  daysOverdue: number;
}

const CONTACTED_STATUSES = new Set(['Email sent', 'LinkedIn message sent']);
const TERMINAL_OUTCOMES = new Set([
  'Interview',
  'Assessment',
  'Rejected',
  'No response - move on',
  'Not suitable',
  'Keep in touch',
  'Opportunity found',
]);

export function computeFollowUpState(input: FollowUpStateInput): ComputedFollowUpState {
  const today = input.today ?? getLocalDateString();
  const outreach = input.outreachStatus || 'Not contacted';
  const outcome = input.outcome || 'Pending';

  let firstContactDate = input.firstContactDate && isValidIsoDate(input.firstContactDate)
    ? input.firstContactDate
    : null;

  let fu1Due = input.followUp1Due && isValidIsoDate(input.followUp1Due) ? input.followUp1Due : null;
  let fu2Due = input.followUp2Due && isValidIsoDate(input.followUp2Due) ? input.followUp2Due : null;
  let fu1Status = input.followUp1Status || 'Not due';
  let fu2Status = input.followUp2Status || 'Not due';
  let overallStatus = input.followUpStatus || 'Not started';
  let nextDate = input.nextFollowUpDate && isValidIsoDate(input.nextFollowUpDate)
    ? input.nextFollowUpDate
    : null;

  // 1. Reply received or terminal stop conditions
  const hasReplied =
    outreach === 'Replied' ||
    overallStatus === 'Reply received - stop' ||
    fu1Status === 'Replied' ||
    fu2Status === 'Replied';

  if (hasReplied) {
    if (fu1Status === 'Not due' || fu1Status === 'Due') fu1Status = 'Cancelled';
    if (fu2Status === 'Not due' || fu2Status === 'Due') fu2Status = 'Cancelled';
    return {
      firstContactDate,
      followUp1Due: fu1Due,
      followUp1Status: fu1Status,
      followUp2Due: fu2Due,
      followUp2Status: fu2Status,
      nextFollowUpDate: null,
      followUpStatus: 'Reply received - stop',
      moveOnSuggested: false,
      moveOnEligibleDate: null,
      isDueToday: false,
      isOverdue: false,
      daysOverdue: 0,
    };
  }

  if (outreach === 'Move on' || outcome === 'No response - move on' || overallStatus === 'No response - move on') {
    if (fu1Status === 'Not due' || fu1Status === 'Due') fu1Status = 'Cancelled';
    if (fu2Status === 'Not due' || fu2Status === 'Due') fu2Status = 'Cancelled';
    return {
      firstContactDate,
      followUp1Due: fu1Due,
      followUp1Status: fu1Status,
      followUp2Due: fu2Due,
      followUp2Status: fu2Status,
      nextFollowUpDate: null,
      followUpStatus: 'No response - move on',
      moveOnSuggested: false,
      moveOnEligibleDate: null,
      isDueToday: false,
      isOverdue: false,
      daysOverdue: 0,
    };
  }

  if (outreach === 'Closed' || overallStatus === 'Closed' || TERMINAL_OUTCOMES.has(outcome)) {
    if (fu1Status === 'Not due' || fu1Status === 'Due') fu1Status = 'Cancelled';
    if (fu2Status === 'Not due' || fu2Status === 'Due') fu2Status = 'Cancelled';
    return {
      firstContactDate,
      followUp1Due: fu1Due,
      followUp1Status: fu1Status,
      followUp2Due: fu2Due,
      followUp2Status: fu2Status,
      nextFollowUpDate: null,
      followUpStatus: 'Closed',
      moveOnSuggested: false,
      moveOnEligibleDate: null,
      isDueToday: false,
      isOverdue: false,
      daysOverdue: 0,
    };
  }

  // 2. If initial outreach sent and firstContactDate is present, auto-populate +7 and +14 if blank
  if ((CONTACTED_STATUSES.has(outreach) || firstContactDate) && firstContactDate) {
    if (!fu1Due) fu1Due = addCalendarDays(firstContactDate, 7);
    if (!fu2Due) fu2Due = addCalendarDays(firstContactDate, 14);
  }

  // 3. Determine active step & due status
  let moveOnSuggested = false;
  let moveOnEligibleDate: string | null = null;

  const fu1Done = fu1Status === 'Sent' || fu1Status === 'Skipped' || fu1Status === 'Cancelled';
  const fu2Done = fu2Status === 'Sent' || fu2Status === 'Skipped' || fu2Status === 'Cancelled';

  if (!fu1Done && fu1Due) {
    fu1Status = today >= fu1Due ? 'Due' : 'Not due';
    nextDate = fu1Due;
    overallStatus = today >= fu1Due ? 'Follow-up 1 due' : 'Not started';
  } else if (!fu2Done && fu2Due) {
    fu2Status = today >= fu2Due ? 'Due' : 'Not due';
    nextDate = fu2Due;
    overallStatus =
      today >= fu2Due
        ? 'Follow-up 2 due'
        : fu1Status === 'Sent'
        ? 'Follow-up 1 sent'
        : 'Not started';
  } else if (fu2Status === 'Sent') {
    overallStatus = 'Follow-up 2 sent';
    nextDate = null;
    const anchor =
      (input.followUp2SentDate && isValidIsoDate(input.followUp2SentDate) && input.followUp2SentDate) ||
      fu2Due ||
      (firstContactDate ? addCalendarDays(firstContactDate, 14) : null);
    if (anchor) {
      moveOnEligibleDate = addCalendarDays(anchor, 7);
      if (today >= moveOnEligibleDate) {
        moveOnSuggested = true;
      }
    }
  } else if (fu1Status === 'Sent' && !fu2Due) {
    overallStatus = 'Follow-up 1 sent';
    nextDate = null;
  }

  const isDueToday = Boolean(nextDate && nextDate === today);
  const isOverdue = Boolean(nextDate && nextDate < today);
  const daysOverdue = isOverdue && nextDate ? diffCalendarDays(nextDate, today) : 0;

  return {
    firstContactDate,
    followUp1Due: fu1Due,
    followUp1Status: fu1Status,
    followUp2Due: fu2Due,
    followUp2Status: fu2Status,
    nextFollowUpDate: nextDate,
    followUpStatus: overallStatus,
    moveOnSuggested,
    moveOnEligibleDate,
    isDueToday,
    isOverdue,
    daysOverdue,
  };
}

