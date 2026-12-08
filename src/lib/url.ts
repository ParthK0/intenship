const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'ref',
  'ref_src',
  'source',
]);

const NON_OFFICIAL_IDENTITY_DOMAINS = [
  'linkedin.com',
  'wellfound.com',
  'angel.co',
  'lever.co',
  'jobs.lever.co',
  'greenhouse.io',
  'boards.greenhouse.io',
  'ashbyhq.com',
  'jobs.ashbyhq.com',
  'workday.com',
  'myworkdayjobs.com',
  'indeed.com',
  'naukri.com',
  'internshala.com',
  'glassdoor.com',
  'glassdoor.co.in',
  'ycombinator.com',
  'workatastartup.com',
  'crunchbase.com',
];

export interface UrlValidationResult {
  valid: boolean;
  original: string;
  normalizedUrl: string | null;
  normalizedDomain: string | null;
  isNonOfficialIdentityDomain: boolean;
  error?: string;
}

export function isNonOfficialHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  return NON_OFFICIAL_IDENTITY_DOMAINS.some(
    (d) => host === d || host.endsWith(`.${d}`)
  );
}

export function validateAndNormalizeUrl(raw: string | null | undefined): UrlValidationResult {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return {
      valid: true,
      original: '',
      normalizedUrl: null,
      normalizedDomain: null,
      isNonOfficialIdentityDomain: false,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      original: trimmed,
      normalizedUrl: null,
      normalizedDomain: null,
      isNonOfficialIdentityDomain: false,
      error: `Invalid URL format: "${trimmed}". Must start with http:// or https://`,
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      original: trimmed,
      normalizedUrl: null,
      normalizedDomain: null,
      isNonOfficialIdentityDomain: false,
      error: `Unsupported URL protocol "${parsed.protocol}" in "${trimmed}". Only http/https allowed.`,
    };
  }

  const normalizedHost = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (!normalizedHost || !normalizedHost.includes('.')) {
    return {
      valid: false,
      original: trimmed,
      normalizedUrl: null,
      normalizedDomain: null,
      isNonOfficialIdentityDomain: false,
      error: `Invalid hostname in URL "${trimmed}".`,
    };
  }

  const cleanUrl = new URL(parsed.toString());
  cleanUrl.protocol = parsed.protocol.toLowerCase();
  cleanUrl.hostname = normalizedHost;

  for (const key of Array.from(cleanUrl.searchParams.keys())) {
    if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith('utm_')) {
      cleanUrl.searchParams.delete(key);
    }
  }

  let pathname = cleanUrl.pathname;
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  cleanUrl.pathname = pathname;
  cleanUrl.hash = '';

  const normalizedUrl =
    cleanUrl.pathname === '/' && !cleanUrl.search
      ? `${cleanUrl.protocol}//${cleanUrl.host}`
      : cleanUrl.toString().replace(/\/$/, '');

  return {
    valid: true,
    original: trimmed,
    normalizedUrl,
    normalizedDomain: normalizedHost,
    isNonOfficialIdentityDomain: isNonOfficialHost(normalizedHost),
  };
}

export function normalizeCompanyName(name: string | null | undefined): string {
  return (name ?? '')
    .trim()
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\b(pvt|private|ltd|limited|inc|incorporated|llc|llp|corp|corporation|co|technologies|technology|labs)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCountry(country: string | null | undefined): string {
  const c = (country ?? '').trim().toLowerCase();
  if (c === 'usa' || c === 'u.s.' || c === 'u.s.a.' || c === 'united states of america') {
    return 'united states';
  }
  if (c === 'uk' || c === 'u.k.') {
    return 'united kingdom';
  }
  return c;
}

