import { CONTACT_STRATEGY_BY_BAND } from './constants';
import { parseEmployeeBand } from './categorize';

export interface ContactGuidance {
  matchedBandLabel: string;
  primaryRoles: string;
  secondaryRoute: string;
  guidance: string;
  emailSafetyNote: string;
  hasVerifiedEmail: boolean;
}

export function getContactStrategyGuidance(input: {
  employeeBand?: string | null;
  categoryCode?: string | null;
  publicProfessionalEmail?: string | null;
  emailVerificationStatus?: string | null;
}): ContactGuidance {
  const band = parseEmployeeBand(input.employeeBand);
  let matched = CONTACT_STRATEGY_BY_BAND[1]; // default fallback only if no band, overridden below

  if (band) {
    const found = CONTACT_STRATEGY_BY_BAND.find((tier) => {
      if (tier.max === null) return band.min >= tier.min;
      return band.min >= tier.min && (band.max === null ? false : band.max <= tier.max);
    });
    if (found) {
      matched = found;
    } else if (band.min >= 500 && band.max === null) {
      matched = CONTACT_STRATEGY_BY_BAND[4]; // 500-4,999 / 500+
    } else if (band.min >= 1 && band.max !== null && band.max <= 49) {
      matched = CONTACT_STRATEGY_BY_BAND[1]; // 1-49 -> CTO / Founder / Engineering Lead
    }
  } else {
    // Infer guidance only from explicit Category_Code if Employee_Band missing
    switch (input.categoryCode) {
      case 'C1_GLOBAL_MNC':
        matched = CONTACT_STRATEGY_BY_BAND[5];
        break;
      case 'C2_IND_LARGE':
        matched = CONTACT_STRATEGY_BY_BAND[4];
        break;
      case 'C3_IND_MID':
        matched = CONTACT_STRATEGY_BY_BAND[3];
        break;
      case 'C4_IND_SMALL':
        matched = CONTACT_STRATEGY_BY_BAND[2];
        break;
      case 'C5_IND_EARLY':
      case 'C7_INT_EARLY':
        matched = CONTACT_STRATEGY_BY_BAND[1];
        break;
      case 'C6_INT_SCALE':
        matched = CONTACT_STRATEGY_BY_BAND[4];
        break;
      default:
        matched = {
          band: 'Band unknown',
          min: 0,
          max: null,
          primaryRoles: 'Verify headcount first (Founder/CTO for <50, EM/Recruiter for larger teams)',
          secondaryRoute: 'Company Careers / Contact page or LinkedIn',
          guidance: 'Do not guess contact roles or emails until headcount is checked.',
        };
    }
  }

  const email = (input.publicProfessionalEmail ?? '').trim();
  const verif = (input.emailVerificationStatus ?? '').trim();
  const hasVerifiedEmail = Boolean(email) && verif === 'Verified public email';

  let emailSafetyNote = 'No verified public email stored — use the suggested contact role via LinkedIn or official company contact/careers route.';
  if (email && verif === 'Verified public email') {
    emailSafetyNote = `Verified public professional email available (${email}). Manual outreach only.`;
  } else if (email && verif === 'Do not use') {
    emailSafetyNote = 'Stored email is marked "Do not use". Prefer LinkedIn or official careers page.';
  } else if (email) {
    emailSafetyNote = `Stored email (${email}) is "${verif || 'Unverified'}". Verify source before using.`;
  }

  return {
    matchedBandLabel: matched.band,
    primaryRoles: matched.primaryRoles,
    secondaryRoute: matched.secondaryRoute,
    guidance: matched.guidance,
    emailSafetyNote,
    hasVerifiedEmail,
  };
}

