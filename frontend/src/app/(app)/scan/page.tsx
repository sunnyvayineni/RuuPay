import type { Metadata } from 'next';
import { ScanPage } from '@/components/pages/scan';

export const metadata: Metadata = { title: 'Scan and pay' };

export default function Page() {
  return <ScanPage />;
}
