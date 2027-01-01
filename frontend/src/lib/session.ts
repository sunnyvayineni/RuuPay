import type { NextRequest } from 'next/server';

export const SESSION_COOKIE = 'ruupay_session';

export function sessionCookie(token: string, request: NextRequest) {
  const protocol = request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol;
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: protocol.startsWith('https'),
    path: '/',
    maxAge: 7 * 24 * 60 * 60, // as long as the server knows it
  };
}
