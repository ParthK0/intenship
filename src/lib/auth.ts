export const AUTH_COOKIE_NAME = 'icrm_session';
const SESSION_TTL_SECONDS = 14 * 24 * 60 * 60; // 14 days

export function getAuthPassword(): string {
  return (process.env.CRM_PASSWORD ?? '').trim();
}

export function getAuthSecret(): string {
  return (process.env.AUTH_SECRET ?? '').trim() || getAuthPassword();
}

export function isAuthEnabled(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return true;
  }
  return getAuthPassword().length > 0;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return toHex(sig);
}

export async function verifyPasswordMatch(
  candidate: string,
  expected: string
): Promise<boolean> {
  if (!expected) return false;
  const enc = new TextEncoder();
  const [aDigest, bDigest] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(candidate)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  return constantTimeEqualHex(toHex(aDigest), toHex(bDigest));
}

export async function createSessionToken(
  secret: string,
  ttlSeconds: number = SESSION_TTL_SECONDS
): Promise<string> {
  const exp = Date.now() + ttlSeconds * 1000;
  const payload = String(exp);
  const sig = await hmacSha256Hex(secret, payload);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  secret: string
): Promise<boolean> {
  if (!token || !secret) return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d+$/.test(payload) || !/^[0-9a-f]{64}$/.test(sig)) {
    return false;
  }
  const exp = Number(payload);
  if (!Number.isFinite(exp) || exp <= Date.now()) {
    return false;
  }
  const expectedSig = await hmacSha256Hex(secret, payload);
  return constantTimeEqualHex(sig, expectedSig);
}

