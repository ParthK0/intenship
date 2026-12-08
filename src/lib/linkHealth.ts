export type LinkStatusCategory =
  | 'ok'
  | 'redirect'
  | 'dead'
  | 'blocked'
  | 'unreachable';

export interface SingleLinkCheckResult {
  url: string;
  status: LinkStatusCategory;
  httpStatus: number | null;
  redirectTarget?: string | null;
  message: string;
  checkedAt: string;
}

export function classifyHttpStatus(
  httpStatus: number,
  redirectTarget?: string | null
): { status: LinkStatusCategory; message: string } {
  if (httpStatus >= 200 && httpStatus < 300) {
    return { status: 'ok', message: `OK (${httpStatus})` };
  }
  if (httpStatus >= 300 && httpStatus < 400) {
    return {
      status: 'redirect',
      message: redirectTarget
        ? `Redirect (${httpStatus}) → ${redirectTarget}`
        : `Redirect (${httpStatus})`,
    };
  }
  if (httpStatus === 404 || httpStatus === 410) {
    return { status: 'dead', message: `Not found / closed (${httpStatus})` };
  }
  if (httpStatus === 401 || httpStatus === 403 || httpStatus === 429 || httpStatus === 405) {
    return {
      status: 'blocked',
      message: `Manual check needed (HTTP ${httpStatus})`,
    };
  }
  if (httpStatus >= 500) {
    return { status: 'unreachable', message: `Server error (${httpStatus})` };
  }
  return { status: 'blocked', message: `HTTP ${httpStatus}` };
}

export function isBlockedPrivateHost(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return true;
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  // Block IPv4 private, loopback, and link-local ranges (SSRF guard)
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

export async function checkPublicUrlHealth(
  rawUrl: string,
  timeoutMs: number = 5000
): Promise<SingleLinkCheckResult> {
  const url = rawUrl.trim();
  const checkedAt = new Date().toISOString();

  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return {
      url,
      status: 'unreachable',
      httpStatus: null,
      message: 'Invalid URL scheme (must be http/https)',
      checkedAt,
    };
  }

  if (isBlockedPrivateHost(url)) {
    return {
      url,
      status: 'blocked',
      httpStatus: null,
      message: 'Blocked private/internal host',
      checkedAt,
    };
  }

  const attempt = async (method: 'HEAD' | 'GET') => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'InternshipCRM-LinkChecker/1.0',
        },
      });
      return res;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let res = await attempt('HEAD');
    if (res.status === 405 || res.status === 501) {
      res = await attempt('GET');
    }
    const location = res.headers.get('location');
    const classified = classifyHttpStatus(res.status, location);
    return {
      url,
      status: classified.status,
      httpStatus: res.status,
      redirectTarget: location,
      message: classified.message,
      checkedAt,
    };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'AbortError'
        ? 'Timed out after 5s'
        : err instanceof Error
        ? err.message
        : 'Connection failed';
    return {
      url,
      status: 'unreachable',
      httpStatus: null,
      message: `Unreachable (${msg})`,
      checkedAt,
    };
  }
}

