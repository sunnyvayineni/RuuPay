import type { Metadata } from 'next';
import { SendPage } from '@/components/pages/send';

export const metadata: Metadata = { title: 'Pay someone' };

type Link = { to?: string; amount?: string; note?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Link> }) {
  const { to, amount, note } = await searchParams;
  return <SendPage key={`${to}-${amount}-${note}`} to={to} amount={amount} note={note?.slice(0, 140)} />;
}
