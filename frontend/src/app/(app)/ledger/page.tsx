import type { Metadata } from 'next';
import { LedgerPage } from '@/components/pages/ledger';

export const metadata: Metadata = { title: 'History' };

export default function Page() {
  return <LedgerPage />;
}
