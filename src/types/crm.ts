export interface ComputedFollowUp {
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

export interface ActivityRecord {
  id: string;
  activityId: string;
  companyId: string;
  recordId: string | null;
  companyName: string;
  activityDate: string | null;
  activityType: string;
  channel: string | null;
  contactName: string | null;
  contactRole: string | null;
  contactDetail: string | null;
  subjectOrMessageRef: string | null;
  activitySummary: string | null;
  replyStatus: string | null;
  nextAction: string | null;
  nextFollowUpDate: string | null;
  outcome: string | null;
  proofOrThreadUrl: string | null;
  notes: string | null;
  resumeVersion: string | null;
  pitchAngle: string | null;
  createdAt: string;
}

export interface JobOpeningRecord {
  id: string;
  companyId: string;
  roleTitle: string;
  jobUrl: string | null;
  jobLocation: string | null;
  workMode: string | null;
  indiaApplicantEligibility: string | null;
  internshipStatus: string;
  jobPostedDate: string | null;
  applicationDeadline: string | null;
  openingLastVerifiedDate: string | null;
  openingSourceUrl: string | null;
  applicationStatus: string;
  resumeVersion: string | null;
  pitchAngle: string | null;
  isPrimary: boolean;
  lastLinkStatus: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LinkHealthEntry {
  url: string;
  status: 'ok' | 'redirect' | 'dead' | 'blocked' | 'unreachable';
  httpStatus: number | null;
  redirectTarget?: string | null;
  message: string;
  checkedAt: string;
}

export interface ChangeLogRecord {
  id: string;
  companyId: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  source: string;
  createdAt: string;
}

export interface CompanyRecord {
  id: string;
  recordId: string;
  dateAdded: string | null;
  companyName: string;
  websiteUrl: string | null;
  careersUrl: string | null;
  companyLinkedInUrl: string | null;
  categoryCode: string;
  country: string | null;
  cityOrRegion: string | null;
  employeeBand: string | null;
  employeeCountEstimate: string | null;
  headcountSourceUrl: string | null;
  industry: string | null;
  productOrServiceDesc: string | null;
  relevantTeamsOrRoles: string | null;
  techStackOrTools: string | null;
  whyCompanyFitsProfile: string | null;
  internshipStatus: string;
  internshipRoleTitle: string | null;
  jobUrl: string | null;
  jobLocation: string | null;
  workMode: string | null;
  indiaApplicantEligibility: string | null;
  jobPostedDate: string | null;
  applicationDeadline: string | null;
  openingLastVerifiedDate: string | null;
  openingSourceUrl: string | null;
  contactName: string | null;
  contactTitle: string | null;
  contactLinkedInUrl: string | null;
  publicProfessionalEmail: string | null;
  emailVerificationStatus: string | null;
  recommendedContactRole: string | null;
  recommendedContactChannel: string | null;
  priority: string;
  outreachStatus: string;
  firstContactDate: string | null;
  followUp1Due: string | null;
  followUp1Status: string;
  followUp2Due: string | null;
  followUp2Status: string;
  nextFollowUpDate: string | null;
  followUpStatus: string;
  outcome: string;
  lastUpdatedDate: string | null;
  researchSourceUrl1: string | null;
  researchSourceUrl2: string | null;
  researchNotes: string | null;
  ownerNotes: string | null;
  normalizedDomain: string | null;
  normalizedWebsiteUrl: string | null;
  classificationReason: string | null;
  manuallyEditedFields: string;
  urlWarningsJson: string;
  moveOnSuggested: boolean;
  linkHealthJson: string;
  linksLastCheckedAt: string | null;
  resumeVersion: string | null;
  pitchAngle: string | null;
  createdAt: string;
  updatedAt: string;
  activities?: ActivityRecord[];
  changeLogs?: ChangeLogRecord[];
  jobOpenings?: JobOpeningRecord[];
  computedFollowUp?: ComputedFollowUp;
}

