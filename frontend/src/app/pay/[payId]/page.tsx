import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { readCode, sendPage } from '@/lib/qr';
import { SESSION_COOKIE } from '@/lib/session';

type Props = { params: Promise<{ payId: string }>; searchParams: Promise<{ amount?: string; note?: string }> };

/** Where QR codes and shared links lead. A phone's own camera app can open it too. */
export default async function Page({ params, searchParams }: Props) {
  const { payId } = await params;
  const details = new URLSearchParams((await searchParams) as Record<string, string>);
  const code = readCode(`https://ruupay.invalid/pay/${payId}?${details}`);
  if (!code || code === 'real-upi') notFound();
  const page = sendPage(code);
  redirect((await cookies()).has(SESSION_COOKIE) ? page : `/login?next=${encodeURIComponent(page)}`);
}
