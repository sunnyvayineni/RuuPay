import type { Metadata } from 'next';
import { ScanPage } from '@/components/pages/scan';

export const metadata: Metadata = { title: 'Scan and pay' };

export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const start = (await searchParams).show === 'code' ? 'code' : 'scan';
  return <ScanPage key={start} start={start} />;
}
