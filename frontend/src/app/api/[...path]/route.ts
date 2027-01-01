import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, sessionCookie } from '@/lib/session';

const SERVER = (process.env.BACKEND_URL ?? 'http://localhost:9080').replace(/\/+$/, '');
/** Live connections stay open. Where a host ends them after five minutes, the page connects again by itself. */
export const maxDuration = 300;

const GIVES_A_TOKEN = new Set(['auth/login', 'auth/register', 'auth/code']);

/**
 * Passes requests on to the Rust server. The login token stays in an HttpOnly cookie, so no script
 * in the browser can read it. Only this server sees it and adds it to the request.
 */
async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (path.some((part) => part === '.' || part === '..' || part === '')) {
    return Response.json({ error: 'Not found' }, { status: 404 });
  }

  // Other websites must not use the visitor's login
  const origin = request.headers.get('origin');
  if (request.method !== 'GET' && origin && new URL(origin).host !== request.headers.get('host')) {
    return Response.json({ error: 'This request came from another website.' }, { status: 403 });
  }

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const headers = new Headers({ 'User-Agent': request.headers.get('user-agent') ?? '' });
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const hasBody = request.method !== 'GET' && request.method !== 'DELETE';
  if (hasBody) headers.set('Content-Type', 'application/json');

  let answer: Response;
  try {
    answer = await fetch(`${SERVER}/api/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      cache: 'no-store',
      signal: request.signal, // a closed page also closes its live connection
    });
  } catch {
    return Response.json({ error: 'We can’t reach RuuPay right now. Please try again.' }, { status: 503 });
  }

  if (answer.ok && GIVES_A_TOKEN.has(path.join('/'))) {
    const { token: newToken, ...rest } = await answer.json();
    if (newToken) jar.set(sessionCookie(newToken, request));
    return Response.json(rest);
  }
  if ((answer.status === 401 || path.join('/') === 'auth/logout') && token) {
    jar.delete(SESSION_COOKIE);
  }

  const type = answer.headers.get('content-type') ?? 'application/json';
  return new Response(answer.body, {
    status: answer.status,
    headers: {
      'Content-Type': type,
      'Cache-Control': type.startsWith('text/event-stream') ? 'no-store, no-transform' : 'no-store',
    },
  });
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
