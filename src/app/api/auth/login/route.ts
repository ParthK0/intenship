import { NextRequest, NextResponse } from 'next/server';
import {
  AUTH_COOKIE_NAME,
  createSessionToken,
  getAuthPassword,
  getAuthSecret,
  verifyPasswordMatch,
} from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const password = String(body.password ?? '');
    const expected = getAuthPassword();

    if (!expected) {
      return NextResponse.json(
        {
          error:
            'CRM_PASSWORD is not configured in environment variables. Set CRM_PASSWORD in Vercel Project Settings -> Environment Variables.',
        },
        { status: 503 }
      );
    }

    const ok = await verifyPasswordMatch(password, expected);
    if (!ok) {
      return NextResponse.json({ error: 'Invalid passcode.' }, { status: 401 });
    }

    const token = await createSessionToken(getAuthSecret());
    const res = NextResponse.json({ ok: true });
    res.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 14 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid login request' }, { status: 400 });
  }
}

