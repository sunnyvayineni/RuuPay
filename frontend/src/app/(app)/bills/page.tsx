import type { Metadata } from 'next';
import { BillsPage } from '@/components/pages/bills';
import type { BillerKind } from '@/lib/types';

export const metadata: Metadata = { title: 'Recharge and bills' };

const KINDS: BillerKind[] = ['MOBILE', 'ELECTRICITY', 'WATER', 'GAS', 'INTERNET', 'TV'];

export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind } = await searchParams;
  const start = KINDS.find((known) => known === kind) ?? 'MOBILE';
  return <BillsPage key={start} start={start} />;
}
