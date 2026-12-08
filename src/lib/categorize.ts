import { CategoryCode, VALID_CATEGORY_CODES } from './constants';
import { normalizeCountry } from './url';

export interface CategorizationResult {
  categoryCode: CategoryCode;
  reason: string;
  autoClassified: boolean;
}

interface ParsedBand {
  raw: string;
  min: number;
  max: number | null;
}

export function parseEmployeeBand(bandRaw: string | null | undefined): ParsedBand | null {
  const raw = (bandRaw ?? '').trim();
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, '').replace(/[–—]/g, '-').replace(/\s+/g, '');

  const plusMatch = cleaned.match(/^(\d+)\+$/);
  if (plusMatch) {
    return { raw, min: Number(plusMatch[1]), max: null };
  }

  const rangeMatch = cleaned.match(/^(\d+)-(\d+)$/);
  if (rangeMatch) {
    const min = Number(rangeMatch[1]);
    const max = Number(rangeMatch[2]);
    if (min <= max) return { raw, min, max };
  }

  return null;
}

export function categorizeCompany(input: {
  categoryCode?: string | null;
  country?: string | null;
  employeeBand?: string | null;
}): CategorizationResult {
  const explicit = (input.categoryCode ?? '').trim().toUpperCase();

  if (explicit) {
    if (VALID_CATEGORY_CODES.includes(explicit as CategoryCode)) {
      if (explicit === 'REVIEW_REQUIRED') {
        return {
          categoryCode: 'REVIEW_REQUIRED',
          reason: 'Explicitly marked REVIEW_REQUIRED in import/record.',
          autoClassified: false,
        };
      }
      return {
        categoryCode: explicit as CategoryCode,
        reason: `Explicit Category_Code: ${explicit}`,
        autoClassified: false,
      };
    }
    return {
      categoryCode: 'REVIEW_REQUIRED',
      reason: `Invalid Category_Code "${input.categoryCode}". Expected one of ${VALID_CATEGORY_CODES.join(', ')}.`,
      autoClassified: true,
    };
  }

  const normCountry = normalizeCountry(input.country);
  const band = parseEmployeeBand(input.employeeBand);

  if (!normCountry && !band) {
    return {
      categoryCode: 'REVIEW_REQUIRED',
      reason: 'Missing Category_Code, Country, and Employee_Band.',
      autoClassified: true,
    };
  }
  if (!normCountry || normCountry === 'unknown' || normCountry === 'global' || normCountry === 'remote') {
    return {
      categoryCode: 'REVIEW_REQUIRED',
      reason: `Cannot infer category without a specific Country (got "${input.country || 'blank'}").`,
      autoClassified: true,
    };
  }
  if (!band) {
    return {
      categoryCode: 'REVIEW_REQUIRED',
      reason: `Missing or unrecognized Employee_Band ("${input.employeeBand || 'blank'}"). Never guessing headcount from domain or brand.`,
      autoClassified: true,
    };
  }

  const isIndia = normCountry === 'india';

  // 5,000+ tier
  if (band.min >= 5000) {
    if (isIndia) {
      return {
        categoryCode: 'REVIEW_REQUIRED',
        reason: `Country is India with Employee_Band "${band.raw}" (matches both C1_GLOBAL_MNC 5,000+ and C2_IND_LARGE 500+). Please confirm.`,
        autoClassified: true,
      };
    }
    return {
      categoryCode: 'C1_GLOBAL_MNC',
      reason: `Inferred from Country="${input.country}" and Employee_Band="${band.raw}" (5,000+).`,
      autoClassified: true,
    };
  }

  if (isIndia) {
    if (band.min >= 500) {
      return {
        categoryCode: 'C2_IND_LARGE',
        reason: `Inferred from India + Employee_Band="${band.raw}" (500+).`,
        autoClassified: true,
      };
    }
    if (band.min >= 100 && band.max !== null && band.max <= 499) {
      return {
        categoryCode: 'C3_IND_MID',
        reason: `Inferred from India + Employee_Band="${band.raw}" (100–499).`,
        autoClassified: true,
      };
    }
    if (band.min >= 50 && band.max !== null && band.max <= 99) {
      return {
        categoryCode: 'C4_IND_SMALL',
        reason: `Inferred from India + Employee_Band="${band.raw}" (50–99).`,
        autoClassified: true,
      };
    }
    if (band.min >= 1 && band.max !== null && band.max <= 49) {
      return {
        categoryCode: 'C5_IND_EARLY',
        reason: `Inferred from India + Employee_Band="${band.raw}" (1–49).`,
        autoClassified: true,
      };
    }
  } else {
    // Outside India
    if (band.min >= 50 && band.max !== null && band.max <= 4999) {
      return {
        categoryCode: 'C6_INT_SCALE',
        reason: `Inferred from "${input.country}" (Outside India) + Employee_Band="${band.raw}" (50–4,999).`,
        autoClassified: true,
      };
    }
    if (band.min >= 1 && band.max !== null && band.max <= 49) {
      return {
        categoryCode: 'C7_INT_EARLY',
        reason: `Inferred from "${input.country}" (Outside India) + Employee_Band="${band.raw}" (1–49).`,
        autoClassified: true,
      };
    }
  }

  return {
    categoryCode: 'REVIEW_REQUIRED',
    reason: `Employee_Band "${band.raw}" spans multiple category tiers for "${input.country}". Please select Category_Code manually.`,
    autoClassified: true,
  };
}

