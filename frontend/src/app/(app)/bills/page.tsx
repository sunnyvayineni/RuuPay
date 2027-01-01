import type { Metadata } from 'next';
import { BillsPage } from '@/components/pages/bills';

export const metadata: Metadata = { title: 'Recharge and bills' };

export default function Page() {
  return <BillsPage />;
}
